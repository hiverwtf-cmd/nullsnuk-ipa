import UIKit
import MetalKit
import AVFoundation

final class GameViewController: UIViewController, GameWorldDelegate {
    private var mtkView: MTKView!
    private var renderer: GameRenderer!
    private var overlay: TouchOverlayView!
    private let world = GameWorld()

    private var musicPlayer: AVAudioPlayer?
    private var musicWasPlaying: Bool = false

    override var prefersStatusBarHidden: Bool { return true }
    override var prefersHomeIndicatorAutoHidden: Bool { return true }
    override var supportedInterfaceOrientations: UIInterfaceOrientationMask { return .landscape }
    override var preferredInterfaceOrientationForPresentation: UIInterfaceOrientation { return .landscapeRight }

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = UIColor(red: 120.0 / 255.0, green: 120.0 / 255.0, blue: 120.0 / 255.0, alpha: 1.0)
        UIApplication.shared.isIdleTimerDisabled = true

        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .default, options: [])
        try? AVAudioSession.sharedInstance().setActive(true)

        world.delegate = self
        world.loadLevel()

        mtkView = MTKView(frame: view.bounds)
        mtkView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        renderer = GameRenderer(mtkView: mtkView, world: world)
        mtkView.delegate = renderer
        view.addSubview(mtkView)

        overlay = TouchOverlayView(world: world)
        overlay.frame = view.bounds
        overlay.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        view.addSubview(overlay)

        NotificationCenter.default.addObserver(
            self, selector: #selector(appWillResignActive),
            name: UIApplication.willResignActiveNotification, object: nil
        )
        NotificationCenter.default.addObserver(
            self, selector: #selector(appDidBecomeActive),
            name: UIApplication.didBecomeActiveNotification, object: nil
        )
    }

    deinit {
        NotificationCenter.default.removeObserver(self)
        stopMusicInternal()
    }

    @objc private func appWillResignActive() {
        mtkView.isPaused = true
        if let p = musicPlayer, p.isPlaying {
            musicWasPlaying = true
            p.pause()
        } else {
            musicWasPlaying = false
        }
    }

    @objc private func appDidBecomeActive() {
        mtkView.isPaused = false
        if musicWasPlaying {
            musicPlayer?.play()
        }
    }

    // MARK: - GameWorldDelegate

    func onPlayNullSnukMusic() {
        DispatchQueue.main.async { [weak self] in
            guard let self = self else { return }
            self.stopMusicInternal()
            let url = Bundle.main.url(forResource: "null_snuk", withExtension: "m4a", subdirectory: "GameAssets/audio")
                ?? Bundle.main.url(forResource: "null_snuk", withExtension: "wav", subdirectory: "GameAssets/audio")
            guard let audioUrl = url else { return }
            do {
                let player = try AVAudioPlayer(contentsOf: audioUrl)
                player.numberOfLoops = 0
                player.prepareToPlay()
                player.play()
                self.musicPlayer = player
                self.musicWasPlaying = true
            } catch {
                // Ignore audio errors gracefully
            }
        }
    }

    func onStopMusic() {
        DispatchQueue.main.async { [weak self] in
            self?.stopMusicInternal()
        }
    }

    func onPlayerCaught() {
        DispatchQueue.main.async { [weak self] in
            self?.stopMusicInternal()
            // Instant crash/close to home screen when NULL SNUK catches player during chase
            exit(0)
        }
    }

    private func stopMusicInternal() {
        musicWasPlaying = false
        musicPlayer?.stop()
        musicPlayer = nil
    }
}
