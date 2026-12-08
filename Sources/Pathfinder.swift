import Foundation

/// 16x16 grid A* pathfinder matching Clickteam Fusion pathfind.mfx settings
/// (5000x2400 world -> 313x151 cells, 8-directional diagonals enabled).
final class Pathfinder {
    static let cellSize: Int = 16
    static let gridW: Int = 5000 / cellSize + 1 // 313
    static let gridH: Int = 2400 / cellSize + 1 // 151
    private static let total: Int = gridW * gridH

    private var blocked = [Bool](repeating: false, count: total)
    private var gScore = [Int](repeating: Int.max, count: total)
    private var fScore = [Int](repeating: 0, count: total)
    private var cameFrom = [Int](repeating: -1, count: total)
    private var state = [UInt8](repeating: 0, count: total) // 0=unvisited, 1=open, 2=closed

    private var heap = [Int](repeating: 0, count: total)
    private var heapPos = [Int](repeating: 0, count: total)
    private var heapSize: Int = 0

    private static let dx: [Int] = [1, -1, 0, 0, 1, 1, -1, -1]
    private static let dy: [Int] = [0, 0, 1, -1, 1, -1, 1, -1]
    private static let cost: [Int] = [10, 10, 10, 10, 14, 14, 14, 14]

    func clearObstacles() {
        for i in 0..<Self.total {
            blocked[i] = false
        }
    }

    func markObstacleRect(left: Float, top: Float, right: Float, bottom: Float) {
        let gx0 = clampX(Int(left / Float(Self.cellSize)))
        let gy0 = clampY(Int(top / Float(Self.cellSize)))
        let gx1 = clampX(Int(right / Float(Self.cellSize)))
        let gy1 = clampY(Int(bottom / Float(Self.cellSize)))
        for y in gy0...gy1 {
            let row = y * Self.gridW
            for x in gx0...gx1 {
                blocked[row + x] = true
            }
        }
    }

    private func clampX(_ x: Int) -> Int {
        return max(0, min(Self.gridW - 1, x))
    }

    private func clampY(_ y: Int) -> Int {
        return max(0, min(Self.gridH - 1, y))
    }

    private func findNearestOpen(_ cxIn: Int, _ cyIn: Int) -> Int {
        let cx = clampX(cxIn)
        let cy = clampY(cyIn)
        if !blocked[cy * Self.gridW + cx] {
            return cy * Self.gridW + cx
        }
        for r in 1...6 {
            for dy in -r...r {
                for dx in -r...r {
                    if abs(dx) != r && abs(dy) != r { continue }
                    let nx = cx + dx
                    let ny = cy + dy
                    if nx >= 0 && nx < Self.gridW && ny >= 0 && ny < Self.gridH {
                        let idx = ny * Self.gridW + nx
                        if !blocked[idx] { return idx }
                    }
                }
            }
        }
        return cy * Self.gridW + cx
    }

    func findPath(startX: Int, startY: Int, goalX: Int, goalY: Int) -> [Int]? {
        let start = findNearestOpen(startX, startY)
        let goal = findNearestOpen(goalX, goalY)
        if start == goal { return nil }

        for i in 0..<Self.total {
            state[i] = 0
            gScore[i] = Int.max
        }
        heapSize = 0

        let gx = goal % Self.gridW
        let gy = goal / Self.gridW

        gScore[start] = 0
        fScore[start] = heuristic(start % Self.gridW, start / Self.gridW, gx, gy)
        cameFrom[start] = -1
        state[start] = 1
        heapPush(start)

        while heapSize > 0 {
            let cur = heapPop()
            if cur == goal {
                var path: [Int] = []
                var n = goal
                while n != -1 && n != start {
                    path.append(n)
                    n = cameFrom[n]
                }
                path.reverse()
                return path
            }

            state[cur] = 2
            let cx = cur % Self.gridW
            let cy = cur / Self.gridW
            let curG = gScore[cur]

            for d in 0..<8 {
                let nx = cx + Self.dx[d]
                let ny = cy + Self.dy[d]
                if nx < 0 || nx >= Self.gridW || ny < 0 || ny >= Self.gridH { continue }
                let nb = ny * Self.gridW + nx
                if state[nb] == 2 { continue }
                if blocked[nb] && nb != goal { continue }
                if d >= 4 {
                    if blocked[cy * Self.gridW + nx] || blocked[ny * Self.gridW + cx] { continue }
                }
                let tentG = curG + Self.cost[d]
                if tentG < gScore[nb] {
                    cameFrom[nb] = cur
                    gScore[nb] = tentG
                    fScore[nb] = tentG + heuristic(nx, ny, gx, gy)
                    if state[nb] == 0 {
                        state[nb] = 1
                        heapPush(nb)
                    } else {
                        heapSiftUp(heapPos[nb])
                    }
                }
            }
        }
        return nil
    }

    @inline(__always)
    private func heuristic(_ x0: Int, _ y0: Int, _ x1: Int, _ y1: Int) -> Int {
        let dx = abs(x0 - x1)
        let dy = abs(y0 - y1)
        return 10 * (dx + dy) - 6 * min(dx, dy)
    }

    private func heapPush(_ node: Int) {
        let idx = heapSize
        heapSize += 1
        heap[idx] = node
        heapPos[node] = idx
        heapSiftUp(idx)
    }

    private func heapPop() -> Int {
        let top = heap[0]
        heapSize -= 1
        if heapSize > 0 {
            let last = heap[heapSize]
            heap[0] = last
            heapPos[last] = 0
            heapSiftDown(0)
        }
        return top
    }

    private func heapSiftUp(_ idxIn: Int) {
        var idx = idxIn
        let node = heap[idx]
        let fn = fScore[node]
        while idx > 0 {
            let parent = (idx - 1) >> 1
            let pNode = heap[parent]
            if fScore[pNode] <= fn { break }
            heap[idx] = pNode
            heapPos[pNode] = idx
            idx = parent
        }
        heap[idx] = node
        heapPos[node] = idx
    }

    private func heapSiftDown(_ idxIn: Int) {
        var idx = idxIn
        let node = heap[idx]
        let fn = fScore[node]
        let half = heapSize >> 1
        while idx < half {
            var child = (idx << 1) + 1
            var cNode = heap[child]
            var fc = fScore[cNode]
            let right = child + 1
            if right < heapSize && fScore[heap[right]] < fc {
                child = right
                cNode = heap[right]
                fc = fScore[cNode]
            }
            if fn <= fc { break }
            heap[idx] = cNode
            heapPos[cNode] = idx
            idx = child
        }
        heap[idx] = node
        heapPos[node] = idx
    }
}
