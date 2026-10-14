import { describe, expect, it } from 'vitest'
import { PYTHON_BLOCK_HEADER } from './pythonEditor'
describe('Python newline block indentation',()=>{
 it.each(['if ready:', '    if ready:  # check condition', 'elif count > 0:', 'else:', 'for item in values:', 'while pending:', 'def run():', 'class Model:', 'try:', 'except ValueError:', 'finally:', 'with open(path) as file:', 'async def run():', 'async for item in stream:', 'async with lock:', 'match value:', '    case 1:'])('indents one level after %s',line=>{
  expect(PYTHON_BLOCK_HEADER.test(line)).toBe(true)
 })
 it.each(['# if ready:', 'value = "if ready:"', 'print("value:")', 'if ready: run()', 'if ready', 'default:', 'classification:', 'x = {"if": 1}', '    return value'])('does not introduce a block indent after %s',line=>{
  expect(PYTHON_BLOCK_HEADER.test(line)).toBe(false)
 })
})
