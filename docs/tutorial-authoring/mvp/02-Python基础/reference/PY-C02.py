class Experiment:
    def __init__(self, name):
        self.name = name
        self.scores = []

    def add(self, score):
        self.scores.append(score)

    def summary(self):
        mean = sum(self.scores) / len(self.scores) if self.scores else None
        return self.name, len(self.scores), mean
