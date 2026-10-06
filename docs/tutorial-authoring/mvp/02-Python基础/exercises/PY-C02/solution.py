class Experiment:
    def __init__(self, name):
        # TODO: 初始化独立的实验状态。
        raise NotImplementedError("请完成初始化")

    def add(self, score):
        # TODO: 加入记录。
        raise NotImplementedError("请完成 add")

    def summary(self):
        # TODO: 返回名称、数量和均值。
        raise NotImplementedError("请完成 summary")
