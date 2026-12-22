from collections import deque

class Queue:
    
    def __init__(self):
        self.q = deque()

    def enqueue(self, x):
        self.q.append(x)

    def dequeue(self):
        return self.q.popleft()

    def peek(self):
        return self.q[0] if self.q else None

    def __len__(self):
        return len(self.q)

    def __repr__(self):
        return f"Queue({list(self.q)})"

if __name__ == "__main__":
    q = Queue()
    q.enqueue(10); q.enqueue(20); q.enqueue(30)
    print(q, q.peek(), len(q))
    print("dequeued:", q.dequeue(), "->", q)
