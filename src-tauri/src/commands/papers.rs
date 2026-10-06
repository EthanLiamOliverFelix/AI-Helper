use super::data_center;
use base64::Engine;
use serde::{Deserialize, Serialize};
use std::{
    fs,
    io::Read,
    path::{Path, PathBuf},
    sync::atomic::{AtomicU64, Ordering},
    time::{SystemTime, UNIX_EPOCH},
};
use tauri::AppHandle;
static IDS: AtomicU64 = AtomicU64::new(0);
#[tauri::command]
pub async fn list_papers(app: AppHandle) -> Result<Vec<PaperSource>, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let base = root(&app)?;
        let mut papers = Vec::new();
        for entry in fs::read_dir(&base).map_err(|e| e.to_string())?.flatten() {
            let id = entry.file_name().to_string_lossy().into_owned();
            if let Ok(folder) = directory(&base, &id) {
                if let Ok(path) = file_in(&folder, "source.json") {
                    if let Ok(bytes) = fs::read(path) {
                        if let Ok(source) = serde_json::from_slice::<PaperSource>(&bytes) {
                            if source.id == id {
                                papers.push(source)
                            }
                        }
                    }
                }
            }
        }
        papers.sort_by(|a, b| a.id.cmp(&b.id));
        Ok(papers)
    })
    .await
    .map_err(|e| e.to_string())?
}
const MAX_FILE: u64 = 40 * 1024 * 1024;
#[derive(Serialize, Deserialize, Clone)]
#[serde(rename_all = "camelCase")]
pub struct PaperSource {
    pub id: String,
    pub name: String,
    pub format: String,
    pub version: String,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PaperBlock {
    pub id: String,
    pub label: String,
    pub text: String,
    pub page: Option<usize>,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PaperDocument {
    source: PaperSource,
    blocks: Vec<PaperBlock>,
    pdf: Option<String>,
    warning: String,
}
#[derive(Serialize)]
#[serde(rename_all = "camelCase")]
pub struct PaperImport {
    papers: Vec<PaperSource>,
    errors: Vec<String>,
}
fn root(app: &AppHandle) -> Result<PathBuf, String> {
    let path = data_center::root(app)?.join("papers");
    fs::create_dir_all(&path).map_err(|e| e.to_string())?;
    Ok(path)
}
fn directory(root: &Path, id: &str) -> Result<PathBuf, String> {
    if id.is_empty()
        || id.len() > 100
        || !id.bytes().all(|c| c.is_ascii_alphanumeric() || c == b'-')
    {
        return Err("论文标识无效".into());
    }
    let base = fs::canonicalize(root).map_err(|e| e.to_string())?;
    let target = fs::canonicalize(base.join(id)).map_err(|e| e.to_string())?;
    if target == base || !target.starts_with(base) {
        return Err("论文路径无效".into());
    }
    Ok(target)
}
fn file_in(folder: &Path, name: &str) -> Result<PathBuf, String> {
    let path = fs::canonicalize(folder.join(name)).map_err(|e| e.to_string())?;
    if !path.starts_with(folder) || !path.is_file() {
        return Err("论文文件路径无效".into());
    }
    Ok(path)
}
fn import_one(root: &Path, path: &Path) -> Result<PaperSource, String> {
    let format = path
        .extension()
        .and_then(|v| v.to_str())
        .unwrap_or("")
        .to_lowercase();
    if !["pdf", "docx", "md", "markdown", "txt"].contains(&format.as_str()) {
        return Err("支持 PDF、DOCX、Markdown 和 TXT；旧 DOC 请转换为 DOCX".into());
    }
    if !path.is_file() || fs::metadata(path).map_err(|e| e.to_string())?.len() > MAX_FILE {
        return Err("文件不存在或超过 40 MB".into());
    }
    let now = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .unwrap_or_default()
        .as_nanos();
    let id = format!("paper-{now}-{}", IDS.fetch_add(1, Ordering::Relaxed));
    let folder = root.join(&id);
    fs::create_dir(&folder).map_err(|e| e.to_string())?;
    let name = path
        .file_name()
        .unwrap_or_default()
        .to_string_lossy()
        .into_owned();
    let paper = PaperSource {
        id,
        name,
        format,
        version: now.to_string(),
    };
    let operation = (|| {
        fs::copy(path, folder.join(format!("source.{}", paper.format)))
            .map_err(|e| e.to_string())?;
        fs::write(
            folder.join("source.json"),
            serde_json::to_vec(&paper).map_err(|e| e.to_string())?,
        )
        .map_err(|e| e.to_string())
    })();
    if let Err(e) = operation {
        let _ = fs::remove_dir_all(&folder);
        return Err(e);
    }
    Ok(paper)
}
fn text_blocks(text: &str) -> Vec<PaperBlock> {
    let mut result = Vec::new();
    let mut label = "正文".to_owned();
    let mut body = String::new();
    for line in text.lines() {
        if line.starts_with('#') && line.trim_start_matches('#').starts_with(' ') {
            if !body.trim().is_empty() {
                result.push(PaperBlock {
                    id: format!("section:{}", result.len() + 1),
                    label: label.clone(),
                    text: body.trim().into(),
                    page: None,
                });
                body.clear()
            }
            label = line.trim_start_matches('#').trim().into()
        }
        body.push_str(line);
        body.push('\n')
    }
    if !body.trim().is_empty() {
        result.push(PaperBlock {
            id: format!("section:{}", result.len() + 1),
            label,
            text: body.trim().into(),
            page: None,
        })
    }
    result
}
fn docx_text(path: &Path) -> Result<String, String> {
    let mut zip = zip::ZipArchive::new(fs::File::open(path).map_err(|e| e.to_string())?)
        .map_err(|e| e.to_string())?;
    let mut entry = zip
        .by_name("word/document.xml")
        .map_err(|e| e.to_string())?;
    if entry.size() > 8 * 1024 * 1024 {
        return Err("Word 正文超过解析容量，请拆分文档".into());
    }
    let mut xml = String::new();
    entry.read_to_string(&mut xml).map_err(|e| e.to_string())?;
    extract_docx_xml(&xml)
}
fn extract_docx_xml(xml: &str) -> Result<String, String> {
    let paragraph =
        regex::Regex::new(r"(?s)<w:p(?:\s[^>]*)?>(.*?)</w:p>").map_err(|e| e.to_string())?;
    let text = regex::Regex::new(r"(?s)<(?:w|m):t(?:\s[^>]*)?>(.*?)</(?:w|m):t>")
        .map_err(|e| e.to_string())?;
    let heading = regex::Regex::new(r#"<w:pStyle[^>]*w:val="(?:Heading|heading)([1-6])""#)
        .map_err(|e| e.to_string())?;
    let mut output = String::new();
    for p in paragraph.captures_iter(xml) {
        let content = &p[1];
        if let Some(level) = heading.captures(content) {
            output.push_str(&"#".repeat(level[1].parse::<usize>().unwrap_or(1)));
            output.push(' ')
        }
        for t in text.captures_iter(content) {
            let html = scraper::Html::parse_fragment(&t[1]);
            output.extend(html.root_element().text())
        }
        output.push_str("\n\n")
    }
    Ok(output)
}
fn read_document(root: &Path, id: &str) -> Result<PaperDocument, String> {
    let folder = directory(root, id)?;
    let source: PaperSource = serde_json::from_slice(
        &fs::read(file_in(&folder, "source.json")?).map_err(|e| e.to_string())?,
    )
    .map_err(|e| e.to_string())?;
    if source.id != id
        || !["pdf", "docx", "md", "markdown", "txt"].contains(&source.format.as_str())
    {
        return Err("论文元数据无效".into());
    }
    let path = file_in(&folder, &format!("source.{}", source.format))?;
    if fs::metadata(&path).map_err(|e| e.to_string())?.len() > MAX_FILE {
        return Err("论文文件超过 40 MB".into());
    }
    let mut warning = String::new();
    let (blocks, pdf) = if source.format == "pdf" {
        let blocks = match pdf_extract::extract_text_by_pages(&path) {
            Ok(pages) => pages
                .into_iter()
                .enumerate()
                .map(|(i, text)| PaperBlock {
                    id: format!("page:{}", i + 1),
                    label: format!("第 {} 页", i + 1),
                    page: Some(i + 1),
                    text,
                })
                .collect(),
            Err(_) => {
                warning = "无法提取 PDF 文本，可阅读原始页面；扫描件识别将在后续加入。".into();
                Vec::new()
            }
        };
        (
            blocks,
            Some(
                base64::engine::general_purpose::STANDARD
                    .encode(fs::read(path).map_err(|e| e.to_string())?),
            ),
        )
    } else {
        let text = if source.format == "docx" {
            warning = "Word 当前按正文与标题阅读，图片、复杂表格和公式排版请参照原文件。".into();
            docx_text(&path)?
        } else {
            fs::read_to_string(path).map_err(|e| e.to_string())?
        };
        (text_blocks(text.trim_start_matches('\u{feff}')), None)
    };
    if blocks.iter().all(|block| block.text.trim().is_empty()) && warning.is_empty() {
        warning = "未提取到正文。扫描件暂不支持 AI 文本分析。".into()
    }
    Ok(PaperDocument {
        source,
        blocks,
        pdf,
        warning,
    })
}
#[tauri::command]
pub async fn import_papers(app: AppHandle) -> Result<PaperImport, String> {
    let root = root(&app)?;
    tauri::async_runtime::spawn_blocking(move || {
        let selected = rfd::FileDialog::new()
            .set_title("导入论文（保留原文件）")
            .add_filter("论文文档", &["pdf", "docx", "md", "markdown", "txt"])
            .pick_files()
            .unwrap_or_default();
        let mut papers = Vec::new();
        let mut errors = Vec::new();
        for path in selected {
            match import_one(&root, &path) {
                Ok(paper) => papers.push(paper),
                Err(e) => errors.push(format!("{}：{}", path.display(), e)),
            }
        }
        Ok(PaperImport { papers, errors })
    })
    .await
    .map_err(|e| e.to_string())?
}
#[tauri::command]
pub async fn read_paper(app: AppHandle, id: String) -> Result<PaperDocument, String> {
    let root = root(&app)?;
    tauri::async_runtime::spawn_blocking(move || read_document(&root, &id))
        .await
        .map_err(|e| e.to_string())?
}
#[tauri::command]
pub async fn delete_paper(app: AppHandle, id: String) -> Result<(), String> {
    let folder = directory(&root(&app)?, &id)?;
    tauri::async_runtime::spawn_blocking(move || trash::delete(folder).map_err(|e| e.to_string()))
        .await
        .map_err(|e| e.to_string())?
}
#[tauri::command]
pub async fn open_paper_source(app: AppHandle, id: String) -> Result<(), String> {
    let folder = directory(&root(&app)?, &id)?;
    let source: PaperSource = serde_json::from_slice(
        &fs::read(file_in(&folder, "source.json")?).map_err(|e| e.to_string())?,
    )
    .map_err(|e| e.to_string())?;
    if !["pdf", "docx", "md", "markdown", "txt"].contains(&source.format.as_str()) {
        return Err("文档格式无效".into());
    }
    let path = file_in(&folder, &format!("source.{}", source.format))?;
    use tauri_plugin_opener::OpenerExt;
    app.opener()
        .open_path(path.to_string_lossy().to_string(), None::<&str>)
        .map_err(|e| e.to_string())
}
#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn word_and_markdown_have_traceable_sections() {
        let xml = r#"<w:document><w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Method &amp; Results</w:t></w:r></w:p><w:p><w:r><w:t>Hello</w:t></w:r><m:oMath><m:r><m:t>x+y</m:t></m:r></m:oMath></w:p></w:document>"#;
        let text = extract_docx_xml(xml).unwrap();
        let blocks = text_blocks(&text);
        assert_eq!(blocks[0].label, "Method & Results");
        assert!(blocks[0].text.contains("Hellox+y"));
        assert_eq!(blocks[0].id, "section:1");
    }
    #[test]
    fn import_preserves_source_and_guards_paths() {
        let root = std::env::temp_dir().join(format!(
            "paper-tests-{}",
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        fs::create_dir(&root).unwrap();
        let original = root.join("original.md");
        fs::write(&original, "# Intro\noriginal\n# Method\nmethod").unwrap();
        let paper = import_one(&root, &original).unwrap();
        let doc = read_document(&root, &paper.id).unwrap();
        assert_eq!(doc.blocks.len(), 2);
        assert_eq!(doc.blocks[1].label, "Method");
        assert_eq!(
            fs::read_to_string(original).unwrap(),
            "# Intro\noriginal\n# Method\nmethod"
        );
        assert!(directory(&root, "../escape").is_err());
        assert!(file_in(&directory(&root, &paper.id).unwrap(), "../../outside").is_err());
        fs::remove_dir_all(root).unwrap();
    }
    #[test]
    fn imports_compressed_docx_body() {
        use std::io::Write;
        let root = std::env::temp_dir().join(format!(
            "paper-docx-test-{}",
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        fs::create_dir(&root).unwrap();
        let original = root.join("research.docx");
        let mut archive = zip::ZipWriter::new(fs::File::create(&original).unwrap());
        archive
            .start_file(
                "word/document.xml",
                zip::write::FileOptions::default()
                    .compression_method(zip::CompressionMethod::Deflated),
            )
            .unwrap();
        archive.write_all(br#"<w:document><w:p><w:pPr><w:pStyle w:val="Heading1"/></w:pPr><w:r><w:t>Introduction</w:t></w:r></w:p><w:p><w:r><w:t>Compressed Word document.</w:t></w:r></w:p></w:document>"#).unwrap();
        archive.finish().unwrap();
        let paper = import_one(&root, &original).unwrap();
        let document = read_document(&root, &paper.id).unwrap();
        assert_eq!(document.blocks[0].label, "Introduction");
        assert!(document.blocks[0]
            .text
            .contains("Compressed Word document."));
        assert!(document.pdf.is_none());
        fs::remove_dir_all(root).unwrap();
    }
    #[test]
    fn reads_pdf_text_with_original_page_ids() {
        let root = std::env::temp_dir().join(format!(
            "paper-pdf-test-{}",
            SystemTime::now()
                .duration_since(UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        fs::create_dir(&root).unwrap();
        let content = b"BT /F1 18 Tf 50 700 Td (Paper acceptance test.) Tj ET";
        let objects=vec![b"<< /Type /Catalog /Pages 2 0 R >>".to_vec(),b"<< /Type /Pages /Count 1 /Kids [3 0 R] >>".to_vec(),b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 600 780] /Resources << /Font << /F1 5 0 R >> >> /Contents 4 0 R >>".to_vec(),[format!("<< /Length {} >>\nstream\n",content.len()).as_bytes(),content,b"\nendstream"].concat(),b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>".to_vec()];
        let mut pdf = b"%PDF-1.4\n".to_vec();
        let mut positions = Vec::new();
        for (index, object) in objects.iter().enumerate() {
            positions.push(pdf.len());
            pdf.extend(format!("{} 0 obj\n", index + 1).as_bytes());
            pdf.extend(object);
            pdf.extend(b"\nendobj\n");
        }
        let xref = pdf.len();
        pdf.extend(b"xref\n0 6\n0000000000 65535 f \n");
        for position in positions {
            pdf.extend(format!("{position:010} 00000 n \n").as_bytes())
        }
        pdf.extend(
            format!("trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF").as_bytes(),
        );
        let original = root.join("paper.pdf");
        fs::write(&original, pdf).unwrap();
        let paper = import_one(&root, &original).unwrap();
        let document = read_document(&root, &paper.id).unwrap();
        assert_eq!(document.blocks[0].id, "page:1");
        assert!(document.blocks[0].text.contains("Paper acceptance test."));
        assert!(document.pdf.is_some());
        fs::remove_dir_all(root).unwrap();
    }
}
