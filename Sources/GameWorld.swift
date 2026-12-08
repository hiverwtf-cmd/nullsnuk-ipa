import Foundation

protocol GameWorldDelegate: AnyObject {
    func onPlayNullSnukMusic()
    func onStopMusic()
    func onPlayerCaught()
}

/// Exact simulation of NULL SNUK (all 69 Clickteam Fusion events + turbo sprint + crash-on-catch).
final class GameWorld {
    static let frameW: Float = 5000.0
    static let frameH: Float = 2400.0

    struct MeshInstance {
        let x: Float
        let z: Float
    }

    struct RectCollider {
        let minX: Float
        let minY: Float
        let maxX: Float
        let maxY: Float

        init(cx: Float, cy: Float, w: Float, h: Float) {
            self.minX = cx - w * 0.5
            self.maxX = cx + w * 0.5
            self.minY = cy - h * 0.5
            self.maxY = cy + h * 0.5
        }
    }

    final class Door {
        let x: Float
        let y: Float
        let minX: Float
        let minY: Float
        let maxX: Float
        let maxY: Float
        var open: Bool = false
        var timer: Float = 0.0

        init(x: Float, y: Float) {
            self.x = x
            self.y = y
            self.minX = x - 51.0
            self.maxX = x + 51.0
            self.minY = y - 28.0
            self.maxY = y + 29.0
        }
    }

    // Level geometry
    var floors: [MeshInstance] = []
    var stenas: [MeshInstance] = []
    var stenas2: [MeshInstance] = []
    var stenas2D: [MeshInstance] = []
    var solidWalls: [RectCollider] = []
    var doors: [Door] = []

    private var spawnPlayerX: Float = 394.0
    private var spawnPlayerY: Float = 1131.0
    private var spawnEnemyX: Float = 391.0
    private var spawnEnemyY: Float = 968.0
    private var spawnItemX: Float = 635.0
    private var spawnItemY: Float = 1192.0

    // Player state
    var playerX: Float = 394.0
    var playerY: Float = 1131.0
    var playerVx: Float = 0.0
    var playerVy: Float = 0.0
    var cameraYawDeg: Float = 0.0

    // Enemy (NULL SNUK) state
    var enemyX: Float = 391.0
    var enemyY: Float = 968.0
    var enemyStepDelayMs: Float = 70.0
    var bossPhase: Int = 0 // 0=idle, 1=32s countdown, 2=active A* chase
    private var bossTimerMs: Float = 0.0
    private var pathRecalcMs: Float = 0.0
    private var enemyStepAccMs: Float = 0.0
    private var enemyPath: [Int]? = nil
    private var enemyPathIndex: Int = 0
    private var caughtTriggered: Bool = false

    // Throwable item (ПРЕДМЕ)
    var itemAlive: Bool = true
    var itemHeld: Bool = false
    var itemThrown: Bool = false
    var itemX: Float = 635.0
    var itemY: Float = 1192.0
    var itemDirX: Float = 0.0
    var itemDirY: Float = -1.0
    var itemSpriteX: Float = 635.0
    var itemSpriteY: Float = 128.0
    var itemSpriteZ: Float = 1192.0

    // UI hint
    var lookingAtClosedDoor: Bool = false

    // Input state
    var inputMoveX: Float = 0.0
    var inputMoveY: Float = 0.0
    var inputSprint: Bool = false
    private var pendingAction: Bool = false
    private var pendingForcePathfind: Bool = false
    private var pendingReset: Bool = false
    private var pendingYawDelta: Float = 0.0

    private var elapsedMs: Double = 0.0
    private var tickAccum: Float = 0.0
    private static let fixedDt: Float = 1.0 / 60.0

    private let pathfinder = Pathfinder()
    weak var delegate: GameWorldDelegate?

    func addLookDelta(_ deltaDeg: Float) {
        pendingYawDelta += deltaDeg
    }

    func triggerAction() {
        pendingAction = true
    }

    func triggerForcePathfind() {
        pendingForcePathfind = true
    }

    func requestReset() {
        pendingReset = true
    }

    func loadLevel() {
        floors.removeAll()
        stenas.removeAll()
        stenas2.removeAll()
        stenas2D.removeAll()
        solidWalls.removeAll()
        doors.removeAll()
        pathfinder.clearObstacles()

        guard let url = Bundle.main.url(forResource: "level", withExtension: "txt", subdirectory: "GameAssets"),
              let content = try? String(contentsOf: url, encoding: .utf8) else {
            fatalError("Missing GameAssets/level.txt")
        }

        for rawLine in content.components(separatedBy: .newlines) {
            let line = rawLine.trimmingCharacters(in: .whitespacesAndNewlines)
            if line.isEmpty { continue }
            let parts = line.split(whereSeparator: { $0 == " " || $0 == "\t" })
            guard parts.count >= 3,
                  let x = Float(parts[1]),
                  let y = Float(parts[2]) else { continue }
            let tag = String(parts[0])
            switch tag {
            case "POL":
                floors.append(MeshInstance(x: x, z: y))
            case "STENA":
                stenas.append(MeshInstance(x: x, z: y))
                solidWalls.append(RectCollider(cx: x, cy: y, w: 57.0, h: 256.0))
                pathfinder.markObstacleRect(left: x - 28.5, top: y - 128.0, right: x + 28.5, bottom: y + 128.0)
            case "STENA2":
                stenas2.append(MeshInstance(x: x, z: y))
                solidWalls.append(RectCollider(cx: x, cy: y, w: 256.0, h: 57.0))
                pathfinder.markObstacleRect(left: x - 128.0, top: y - 28.5, right: x + 128.0, bottom: y + 28.5)
            case "STENA2D":
                stenas2D.append(MeshInstance(x: x + 90.0, z: y))
                solidWalls.append(RectCollider(cx: x, cy: y, w: 77.0, h: 57.0))
                pathfinder.markObstacleRect(left: x - 38.5, top: y - 28.5, right: x + 38.5, bottom: y + 28.5)
            case "STENA2D2":
                solidWalls.append(RectCollider(cx: x, cy: y, w: 77.0, h: 57.0))
                pathfinder.markObstacleRect(left: x - 38.5, top: y - 28.5, right: x + 38.5, bottom: y + 28.5)
            case "DOOR":
                doors.append(Door(x: x, y: y))
            case "PLAYER":
                spawnPlayerX = x
                spawnPlayerY = y
            case "ENEMY":
                spawnEnemyX = x
                spawnEnemyY = y
            case "ITEM":
                spawnItemX = x
                spawnItemY = y
            default:
                break
            }
        }
        resetState()
    }

    func resetState() {
        playerX = spawnPlayerX
        playerY = spawnPlayerY
        playerVx = 0.0
        playerVy = 0.0
        cameraYawDeg = 0.0

        enemyX = spawnEnemyX
        enemyY = spawnEnemyY
        enemyStepDelayMs = 70.0
        bossPhase = 0
        bossTimerMs = 0.0
        pathRecalcMs = 0.0
        enemyStepAccMs = 0.0
        enemyPath = nil
        enemyPathIndex = 0
        caughtTriggered = false

        itemAlive = true
        itemHeld = false
        itemThrown = false
        itemX = spawnItemX
        itemY = spawnItemY
        itemDirX = 0.0
        itemDirY = -1.0
        itemSpriteX = itemX
        itemSpriteY = 128.0
        itemSpriteZ = itemY

        for d in doors {
            d.open = false
            d.timer = 0.0
        }

        elapsedMs = 0.0
        tickAccum = 0.0
        pendingAction = false
        pendingForcePathfind = false
        pendingReset = false
        pendingYawDelta = 0.0
        delegate?.onStopMusic()
    }

    func update(dtSec rawDt: Float) {
        if pendingReset {
            resetState()
            return
        }
        let dtSec = min(rawDt, 0.1)

        cameraYawDeg += pendingYawDelta
        pendingYawDelta = 0.0
        while cameraYawDeg >= 360.0 { cameraYawDeg -= 360.0 }
        while cameraYawDeg < 0.0 { cameraYawDeg += 360.0 }

        tickAccum += dtSec
        while tickAccum >= Self.fixedDt {
            stepFixed60Hz()
            tickAccum -= Self.fixedDt
        }
    }

    private func stepFixed60Hz() {
        let dtMs: Float = Self.fixedDt * 1000.0
        elapsedMs += Double(dtMs)

        let rad = Double(cameraYawDeg) * Double.pi / 180.0
        let fwdX = Float(sin(rad))
        let fwdY = Float(-cos(rad))
        let rightX = Float(cos(rad))
        let rightY = Float(sin(rad))

        // 1. Player movement (Walk ~355 px/s, Sprint ~1800 px/s)
        var mx = inputMoveX
        var my = inputMoveY
        let mag = sqrt(mx * mx + my * my)
        if mag > 1.0 {
            mx /= mag
            my /= mag
        }

        let accel: Float = inputSprint ? 4.8 : 0.95
        playerVx += (fwdX * my + rightX * mx) * accel
        playerVy += (fwdY * my + rightY * mx) * accel

        playerVx *= 0.84
        playerVy *= 0.84
        if abs(playerVx) < 0.01 { playerVx = 0.0 }
        if abs(playerVy) < 0.01 { playerVy = 0.0 }

        // Sub-stepped X/Y sliding collisions
        let maxStep = max(abs(playerVx), abs(playerVy))
        let subSteps = max(1, Int(ceil(maxStep / 10.0)))
        var stepX = playerVx / Float(subSteps)
        var stepY = playerVy / Float(subSteps)
        for _ in 0..<subSteps {
            if stepX != 0.0 {
                let nextX = playerX + stepX
                if !collidesPlayer(nextX, playerY) {
                    playerX = nextX
                } else {
                    playerVx = 0.0
                    stepX = 0.0
                }
            }
            if stepY != 0.0 {
                let nextY = playerY + stepY
                if !collidesPlayer(playerX, nextY) {
                    playerY = nextY
                } else {
                    playerVy = 0.0
                    stepY = 0.0
                }
            }
        }

        playerX = max(16.0, min(Self.frameW - 16.0, playerX))
        playerY = max(16.0, min(Self.frameH - 16.0, playerY))

        // 2. Door aim check (179x9 ray)
        let aimedDoor = findAimedDoor(px: playerX, py: playerY, fwdX: fwdX, fwdY: fwdY)
        lookingAtClosedDoor = (aimedDoor != nil && !(aimedDoor!.open))

        // 3. Action button (open door / throw ПРЕДМЕ)
        let doAction = pendingAction
        pendingAction = false
        if doAction {
            if let d = aimedDoor {
                d.open = true
                d.timer = 500.0
            }
            if itemAlive && itemHeld {
                itemHeld = false
                itemThrown = true
                itemX = playerX
                itemY = playerY
                itemDirX = fwdX
                itemDirY = fwdY
            }
        }

        // 4. Doors countdown & enemy auto-open
        for d in doors {
            if rectOverlap(enemyX - 15.0, enemyY - 23.0, enemyX + 15.0, enemyY + 24.0,
                           d.minX, d.minY, d.maxX, d.maxY) {
                d.open = true
                d.timer = 500.0
            }
            if d.open {
                d.timer -= 1.5
                if d.timer <= 0.0 {
                    d.timer = 0.0
                    d.open = false
                }
            }
        }

        // 5. Item pickup, carry, throw, bounds & enemy hit
        if itemAlive {
            if !itemHeld && !itemThrown {
                if rectOverlap(playerX - 16.0, playerY - 16.0, playerX + 16.0, playerY + 16.0,
                               itemX - 89.0, itemY - 89.0, itemX + 90.0, itemY + 90.0) {
                    itemHeld = true
                }
            }

            if itemHeld {
                itemX = playerX
                itemY = playerY
                itemDirX = fwdX
                itemDirY = fwdY
            } else if itemThrown {
                itemX += itemDirX * 20.0
                itemY += itemDirY * 20.0
            }

            let bobY: Float = 128.0 + Float(sin((elapsedMs / 3.0) * Double.pi / 180.0)) * 10.0
            if itemHeld || itemThrown {
                itemSpriteX = itemX + itemDirX * 89.0
                itemSpriteY = bobY
                itemSpriteZ = itemY + itemDirY * 89.0
            } else {
                itemSpriteX = itemX
                itemSpriteY = bobY
                itemSpriteZ = itemY
            }

            if itemX <= 0.0 || itemX >= Self.frameW || itemY <= 0.0 || itemY >= Self.frameH {
                itemAlive = false
                itemHeld = false
            }

            if itemAlive && rectOverlap(
                enemyX - 15.0, enemyY - 23.0, enemyX + 15.0, enemyY + 24.0,
                itemX - 89.0, itemY - 89.0, itemX + 90.0, itemY + 90.0
            ) {
                itemAlive = false
                itemHeld = false
                enemyStepDelayMs = max(20.0, enemyStepDelayMs - 50.0)
                if bossPhase == 0 {
                    bossPhase = 1
                    bossTimerMs = 32000.0
                    delegate?.onPlayNullSnukMusic()
                }
            }
        }

        // 6. Boss timer 'начинаем' (32s -> chase)
        if bossPhase == 1 {
            bossTimerMs -= dtMs
            if bossTimerMs <= 0.0 {
                bossPhase = 2
                pathRecalcMs = 500.0
            }
        }

        // 7. NULL SNUK A* pathfinding & movement
        var forcePf = pendingForcePathfind
        pendingForcePathfind = false
        if bossPhase == 2 {
            pathRecalcMs += dtMs
            if pathRecalcMs >= 500.0 {
                pathRecalcMs -= 500.0
                forcePf = true
            }
        }
        if forcePf {
            let sx = Int(enemyX / Float(Pathfinder.cellSize))
            let sy = Int(enemyY / Float(Pathfinder.cellSize))
            let gx = Int(playerX / Float(Pathfinder.cellSize))
            let gy = Int(playerY / Float(Pathfinder.cellSize))
            enemyPath = pathfinder.findPath(startX: sx, startY: sy, goalX: gx, goalY: gy)
            enemyPathIndex = 0
        }

        if let path = enemyPath, enemyPathIndex < path.count {
            enemyStepAccMs += dtMs
            while enemyStepAccMs >= enemyStepDelayMs && enemyPathIndex < path.count {
                enemyStepAccMs -= enemyStepDelayMs
                let cell = path[enemyPathIndex]
                enemyPathIndex += 1
                let cx = cell % Pathfinder.gridW
                let cy = cell / Pathfinder.gridW
                enemyX = Float(cx * Pathfinder.cellSize) + Float(Pathfinder.cellSize) * 0.5
                enemyY = Float(cy * Pathfinder.cellSize) + Float(Pathfinder.cellSize) * 0.5
                checkCaughtDuringChase()
            }
        } else {
            enemyStepAccMs = 0.0
        }

        // 8. Crash/exit immediately if NULL SNUK touches player during chase
        checkCaughtDuringChase()
    }

    private func checkCaughtDuringChase() {
        if bossPhase == 2 && !caughtTriggered {
            if rectOverlap(playerX - 16.0, playerY - 16.0, playerX + 16.0, playerY + 16.0,
                           enemyX - 18.0, enemyY - 24.0, enemyX + 18.0, enemyY + 24.0) {
                caughtTriggered = true
                delegate?.onPlayerCaught()
            }
        }
    }

    private func collidesPlayer(_ px: Float, _ py: Float) -> Bool {
        let l = px - 16.0, t = py - 16.0, r = px + 16.0, b = py + 16.0
        for w in solidWalls {
            if l < w.maxX && r > w.minX && t < w.maxY && b > w.minY {
                return true
            }
        }
        for d in doors {
            if !d.open && l < d.maxX && r > d.minX && t < d.maxY && b > d.minY {
                return true
            }
        }
        return false
    }

    private func findAimedDoor(px: Float, py: Float, fwdX: Float, fwdY: Float) -> Door? {
        for d in doors {
            var dist: Float = 16.0
            while dist <= 179.0 {
                let sx = px + fwdX * dist
                let sy = py + fwdY * dist
                if sx + 4.5 > d.minX && sx - 4.5 < d.maxX &&
                   sy + 4.5 > d.minY && sy - 4.5 < d.maxY {
                    return d
                }
                dist += 10.0
            }
        }
        return nil
    }

    @inline(__always)
    private func rectOverlap(_ l1: Float, _ t1: Float, _ r1: Float, _ b1: Float,
                             _ l2: Float, _ t2: Float, _ r2: Float, _ b2: Float) -> Bool {
        return l1 < r2 && r1 > l2 && t1 < b2 && b1 > t2
    }
}
