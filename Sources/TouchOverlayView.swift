import UIKit

/// Multi-touch controls overlay matching the Android port:
/// - Left joystick: move / strafe (WASD)
/// - Right screen drag: 360 horizontal look
/// - Action button: open door / throw ПРЕДМЕ
/// - Sprint toggle button: БЕГ
/// - Top-right restart button: ↻
final class TouchOverlayView: UIView {
    private let world: GameWorld

    private var joyCx: CGFloat = 0, joyCy: CGFloat = 0, joyR: CGFloat = 0, knobR: CGFloat = 0
    private var actCx: CGFloat = 0, actCy: CGFloat = 0, btnR: CGFloat = 0
    private var sprCx: CGFloat = 0, sprCy: CGFloat = 0, sprR: CGFloat = 0
    private var rstCx: CGFloat = 0, rstCy: CGFloat = 0, rstR: CGFloat = 0

    private var knobX: CGFloat = 0, knobY: CGFloat = 0
    private weak var joyTouch: UITouch?
    private weak var lookTouch: UITouch?
    private weak var actionTouch: UITouch?
    private var lastLookX: CGFloat = 0
    private var sprintToggled: Bool = false

    private var hintTimer: Timer?

    init(world: GameWorld) {
        self.world = world
        super.init(frame: .zero)
        isOpaque = false
        backgroundColor = .clear
        isMultipleTouchEnabled = true

        hintTimer = Timer.scheduledTimer(withTimeInterval: 0.08, repeats: true) { [weak self] _ in
            self?.setNeedsDisplay()
        }
    }

    required init?(coder: NSCoder) {
        fatalError("init(coder:) not supported")
    }

    deinit {
        hintTimer?.invalidate()
    }

    override func layoutSubviews() {
        super.layoutSubviews()
        let w = bounds.width
        let h = bounds.height
        let unit = min(w, h)
        let leftInset = safeAreaInsets.left
        let rightInset = safeAreaInsets.right

        joyR = unit * 0.145
        knobR = joyR * 0.42
        joyCx = leftInset + unit * 0.21
        joyCy = h - unit * 0.23
        if joyTouch == nil {
            knobX = joyCx
            knobY = joyCy
        }

        btnR = unit * 0.105
        actCx = w - rightInset - unit * 0.17
        actCy = h - unit * 0.21

        sprR = unit * 0.082
        sprCx = w - rightInset - unit * 0.17
        sprCy = actCy - btnR - sprR - unit * 0.045

        rstR = unit * 0.048
        rstCx = w - rightInset - unit * 0.08
        rstCy = unit * 0.085
    }

    override func draw(_ rect: CGRect) {
        guard let ctx = UIGraphicsGetCurrentContext() else { return }
        let w = bounds.width
        let h = bounds.height
        if w <= 0 || h <= 0 { return }
        let unit = min(w, h)
        let strokeW = max(2.0, unit * 0.005)

        let ringColor = UIColor(white: 1.0, alpha: 145.0 / 255.0)
        let fillColor = UIColor(red: 20.0 / 255.0, green: 20.0 / 255.0, blue: 20.0 / 255.0, alpha: 70.0 / 255.0)
        let activeColor = UIColor(red: 1.0, green: 195.0 / 255.0, blue: 40.0 / 255.0, alpha: 135.0 / 255.0)
        let dotColor = UIColor(white: 1.0, alpha: 190.0 / 255.0)

        // 1. Subtle center crosshair dot
        let dotR = max(2.5, unit * 0.0045)
        ctx.setFillColor(dotColor.cgColor)
        ctx.fillEllipse(in: CGRect(x: w * 0.5 - dotR, y: h * 0.5 - dotR, width: dotR * 2, height: dotR * 2))

        // 2. Left virtual joystick
        drawCircle(ctx: ctx, cx: joyCx, cy: joyCy, r: joyR, fill: fillColor, stroke: ringColor, lineWidth: strokeW)
        drawCircle(ctx: ctx, cx: knobX, cy: knobY, r: knobR,
                   fill: (joyTouch != nil) ? activeColor : ringColor, stroke: nil, lineWidth: 0)

        // 3. Action button
        let actActive = (actionTouch != nil || world.itemHeld || world.lookingAtClosedDoor)
        drawCircle(ctx: ctx, cx: actCx, cy: actCy, r: btnR, fill: actActive ? activeColor : fillColor, stroke: ringColor, lineWidth: strokeW)
        let actLabel = world.itemHeld ? "БРОСИТЬ" : (world.lookingAtClosedDoor ? "ДВЕРЬ" : "USE")
        drawCenteredText(actLabel, cx: actCx, cy: actCy, fontSize: unit * 0.036)

        // 4. Sprint toggle button
        drawCircle(ctx: ctx, cx: sprCx, cy: sprCy, r: sprR, fill: sprintToggled ? activeColor : fillColor, stroke: ringColor, lineWidth: strokeW)
        drawCenteredText("БЕГ", cx: sprCx, cy: sprCy, fontSize: unit * 0.036)

        // 5. Top-right restart button
        drawCircle(ctx: ctx, cx: rstCx, cy: rstCy, r: rstR, fill: fillColor, stroke: ringColor, lineWidth: strokeW)
        drawCenteredText("↻", cx: rstCx, cy: rstCy, fontSize: unit * 0.042)
    }

    private func drawCircle(ctx: CGContext, cx: CGFloat, cy: CGFloat, r: CGFloat,
                            fill: UIColor?, stroke: UIColor?, lineWidth: CGFloat) {
        let rct = CGRect(x: cx - r, y: cy - r, width: r * 2, height: r * 2)
        if let f = fill {
            ctx.setFillColor(f.cgColor)
            ctx.fillEllipse(in: rct)
        }
        if let s = stroke, lineWidth > 0 {
            ctx.setStrokeColor(s.cgColor)
            ctx.setLineWidth(lineWidth)
            ctx.strokeEllipse(in: rct)
        }
    }

    private func drawCenteredText(_ text: String, cx: CGFloat, cy: CGFloat, fontSize: CGFloat) {
        let attrs: [NSAttributedString.Key: Any] = [
            .font: UIFont.boldSystemFont(ofSize: fontSize),
            .foregroundColor: UIColor(white: 1.0, alpha: 225.0 / 255.0)
        ]
        let ns = text as NSString
        let sz = ns.size(withAttributes: attrs)
        ns.draw(at: CGPoint(x: cx - sz.width * 0.5, y: cy - sz.height * 0.5), withAttributes: attrs)
    }

    override func touchesBegan(_ touches: Set<UITouch>, with event: UIEvent?) {
        for t in touches {
            let p = t.location(in: self)
            if dist(p.x, p.y, rstCx, rstCy) <= rstR * 1.4 {
                sprintToggled = false
                world.inputSprint = false
                world.requestReset()
                setNeedsDisplay()
                continue
            }
            if dist(p.x, p.y, actCx, actCy) <= btnR * 1.25 {
                actionTouch = t
                world.triggerAction()
                setNeedsDisplay()
                continue
            }
            if dist(p.x, p.y, sprCx, sprCy) <= sprR * 1.3 {
                sprintToggled.toggle()
                world.inputSprint = sprintToggled
                setNeedsDisplay()
                continue
            }
            if joyTouch == nil && (dist(p.x, p.y, joyCx, joyCy) <= joyR * 1.75 || p.x < bounds.width * 0.38) {
                joyTouch = t
                updateJoystick(x: p.x, y: p.y)
                setNeedsDisplay()
                continue
            }
            if lookTouch == nil {
                lookTouch = t
                lastLookX = p.x
            }
        }
    }

    override func touchesMoved(_ touches: Set<UITouch>, with event: UIEvent?) {
        for t in touches {
            let p = t.location(in: self)
            if t === joyTouch {
                updateJoystick(x: p.x, y: p.y)
                setNeedsDisplay()
            } else if t === lookTouch {
                let dx = p.x - lastLookX
                lastLookX = p.x
                let degPerPt: CGFloat = 220.0 / max(1.0, bounds.width)
                world.addLookDelta(Float(dx * degPerPt))
            }
        }
    }

    override func touchesEnded(_ touches: Set<UITouch>, with event: UIEvent?) {
        endTouches(touches)
    }

    override func touchesCancelled(_ touches: Set<UITouch>, with event: UIEvent?) {
        endTouches(touches)
    }

    private func endTouches(_ touches: Set<UITouch>) {
        for t in touches {
            if t === joyTouch {
                joyTouch = nil
                resetJoystick()
            }
            if t === lookTouch {
                lookTouch = nil
            }
            if t === actionTouch {
                actionTouch = nil
            }
        }
        setNeedsDisplay()
    }

    private func updateJoystick(x: CGFloat, y: CGFloat) {
        var dx = x - joyCx
        var dy = y - joyCy
        let d = hypot(dx, dy)
        if d > joyR {
            dx = dx / d * joyR
            dy = dy / d * joyR
        }
        knobX = joyCx + dx
        knobY = joyCy + dy

        var nx = Float(dx / max(1.0, joyR))
        var ny = Float(-dy / max(1.0, joyR))
        if abs(nx) < 0.08 { nx = 0.0 }
        if abs(ny) < 0.08 { ny = 0.0 }
        world.inputMoveX = nx
        world.inputMoveY = ny
    }

    private func resetJoystick() {
        knobX = joyCx
        knobY = joyCy
        world.inputMoveX = 0.0
        world.inputMoveY = 0.0
    }

    private func dist(_ x0: CGFloat, _ y0: CGFloat, _ x1: CGFloat, _ y1: CGFloat) -> CGFloat {
        return hypot(x0 - x1, y0 - y1)
    }
}
