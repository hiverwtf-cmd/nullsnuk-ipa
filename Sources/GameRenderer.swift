import Foundation
import Metal
import MetalKit
import QuartzCore
import simd

/// Native Metal 3D renderer replicating NULL SNUK's exact MS3D geometry,
/// OpenGL-Camera (FOV 70, Y=150), OpenGL-LightingAdvanced (global ambient 0.2 +
/// Light 0 at player with 1e-6 quadratic attenuation), and cylindrical 3D billboards.
final class GameRenderer: NSObject, MTKViewDelegate {
    private struct Uniforms {
        var mvp: simd_float4x4
        var model: simd_float4x4
        var lightPosAndUnlit: SIMD4<Float>
    }

    private struct Mesh {
        let buffer: MTLBuffer
        let vertexCount: Int
    }

    private let device: MTLDevice
    private let commandQueue: MTLCommandQueue
    private let pipelineState: MTLRenderPipelineState
    private let depthState: MTLDepthStencilState
    private let samplerRepeat: MTLSamplerState
    private let samplerClamp: MTLSamplerState

    private let meshPol: Mesh
    private let meshStena: Mesh
    private let meshStena2: Mesh
    private let meshStena2D: Mesh
    private let meshDoor: Mesh

    private let texPol: MTLTexture
    private let texStena: MTLTexture
    private let texStenaD: MTLTexture
    private let texDoorC: MTLTexture
    private let texDoorO: MTLTexture
    private let texRoma: MTLTexture
    private let texPula: MTLTexture

    private let world: GameWorld
    private var projMatrix = matrix_identity_float4x4
    private var lastFrameTime: CFTimeInterval = 0

    init(mtkView: MTKView, world: GameWorld) {
        guard let dev = mtkView.device ?? MTLCreateSystemDefaultDevice(),
              let queue = dev.makeCommandQueue() else {
            fatalError("Metal is not supported on this device")
        }
        self.device = dev
        self.commandQueue = queue
        self.world = world

        mtkView.device = dev
        mtkView.colorPixelFormat = .bgra8Unorm
        mtkView.depthStencilPixelFormat = .depth32Float
        mtkView.clearColor = MTLClearColor(red: 120.0 / 255.0, green: 120.0 / 255.0, blue: 120.0 / 255.0, alpha: 1.0)
        mtkView.preferredFramesPerSecond = 60

        guard let library = dev.makeDefaultLibrary(),
              let vertFn = library.makeFunction(name: "vertex_main"),
              let fragFn = library.makeFunction(name: "fragment_main") else {
            fatalError("Failed to load Metal shaders")
        }

        let vDesc = MTLVertexDescriptor()
        vDesc.attributes[0].format = .float3
        vDesc.attributes[0].offset = 0
        vDesc.attributes[0].bufferIndex = 0
        vDesc.attributes[1].format = .float3
        vDesc.attributes[1].offset = 12
        vDesc.attributes[1].bufferIndex = 0
        vDesc.attributes[2].format = .float2
        vDesc.attributes[2].offset = 24
        vDesc.attributes[2].bufferIndex = 0
        vDesc.layouts[0].stride = 32
        vDesc.layouts[0].stepRate = 1
        vDesc.layouts[0].stepFunction = .perVertex

        let pDesc = MTLRenderPipelineDescriptor()
        pDesc.vertexFunction = vertFn
        pDesc.fragmentFunction = fragFn
        pDesc.vertexDescriptor = vDesc
        pDesc.colorAttachments[0].pixelFormat = mtkView.colorPixelFormat
        pDesc.depthAttachmentPixelFormat = mtkView.depthStencilPixelFormat

        do {
            self.pipelineState = try dev.makeRenderPipelineState(descriptor: pDesc)
        } catch {
            fatalError("Failed to create Metal pipeline: \(error)")
        }

        let dsDesc = MTLDepthStencilDescriptor()
        dsDesc.depthCompareFunction = .lessEqual
        dsDesc.isDepthWriteEnabled = true
        self.depthState = dev.makeDepthStencilState(descriptor: dsDesc)!

        let sRep = MTLSamplerDescriptor()
        sRep.minFilter = .linear
        sRep.magFilter = .linear
        sRep.sAddressMode = .repeat
        sRep.tAddressMode = .repeat
        self.samplerRepeat = dev.makeSamplerState(descriptor: sRep)!

        let sClamp = MTLSamplerDescriptor()
        sClamp.minFilter = .linear
        sClamp.magFilter = .linear
        sClamp.sAddressMode = .clampToEdge
        sClamp.tAddressMode = .clampToEdge
        self.samplerClamp = dev.makeSamplerState(descriptor: sClamp)!

        self.meshPol = Self.loadMesh(device: dev, name: "pol")
        self.meshStena = Self.loadMesh(device: dev, name: "stena")
        self.meshStena2 = Self.loadMesh(device: dev, name: "stena2")
        self.meshStena2D = Self.loadMesh(device: dev, name: "stena2D")
        self.meshDoor = Self.loadMesh(device: dev, name: "door")

        let loader = MTKTextureLoader(device: dev)
        self.texPol = Self.loadTexture(loader: loader, name: "pol")
        self.texStena = Self.loadTexture(loader: loader, name: "stena")
        self.texStenaD = Self.loadTexture(loader: loader, name: "stenaD")
        self.texDoorC = Self.loadTexture(loader: loader, name: "doorC")
        self.texDoorO = Self.loadTexture(loader: loader, name: "doorO")
        self.texRoma = Self.loadTexture(loader: loader, name: "roma")
        self.texPula = Self.loadTexture(loader: loader, name: "pula")

        super.init()
        updateProjection(size: mtkView.drawableSize)
    }

    func mtkView(_ view: MTKView, drawableSizeWillChange size: CGSize) {
        updateProjection(size: size)
    }

    private func updateProjection(size: CGSize) {
        let aspect: Float = (size.height > 0) ? Float(size.width / size.height) : (1280.0 / 720.0)
        projMatrix = Self.perspectiveRH(fovyRad: 70.0 * Float.pi / 180.0, aspect: aspect, near: 2.0, far: 10000.0)
    }

    func draw(in view: MTKView) {
        let now = CACurrentMediaTime()
        let dt: Float = (lastFrameTime == 0) ? (1.0 / 60.0) : Float(now - lastFrameTime)
        lastFrameTime = now
        world.update(dtSec: dt)

        guard let passDesc = view.currentRenderPassDescriptor,
              let drawable = view.currentDrawable,
              let cmdBuf = commandQueue.makeCommandBuffer(),
              let enc = cmdBuf.makeRenderCommandEncoder(descriptor: passDesc) else {
            return
        }

        enc.setRenderPipelineState(pipelineState)
        enc.setDepthStencilState(depthState)
        enc.setCullMode(.none)

        let camX = world.playerX
        let camY: Float = 150.0
        let camZ = world.playerY
        let yawRad = world.cameraYawDeg * Float.pi / 180.0

        let viewMat = Self.rotationY(yawRad) * Self.translation(-camX, -camY, -camZ)
        let vp = projMatrix * viewMat
        let lightLit = SIMD4<Float>(camX, 128.0, camZ, 0.0)
        let lightUnlit = SIMD4<Float>(camX, 128.0, camZ, 1.0)

        // 1. Lit MS3D geometry
        enc.setFragmentSamplerState(samplerRepeat, index: 0)
        drawInstances(enc: enc, mesh: meshPol, tex: texPol, instances: world.floors, vp: vp, light: lightLit)
        drawInstances(enc: enc, mesh: meshStena, tex: texStena, instances: world.stenas, vp: vp, light: lightLit)
        drawInstances(enc: enc, mesh: meshStena2, tex: texStena, instances: world.stenas2, vp: vp, light: lightLit)

        enc.setFragmentSamplerState(samplerClamp, index: 0)
        drawInstances(enc: enc, mesh: meshStena2D, tex: texStenaD, instances: world.stenas2D, vp: vp, light: lightLit)

        enc.setVertexBuffer(meshDoor.buffer, offset: 0, index: 0)
        for d in world.doors {
            enc.setFragmentTexture(d.open ? texDoorO : texDoorC, index: 0)
            let model = Self.translation(d.x, 0.0, d.y)
            var u = Uniforms(mvp: vp * model, model: model, lightPosAndUnlit: lightLit)
            enc.setVertexBytes(&u, length: MemoryLayout<Uniforms>.stride, index: 1)
            enc.setFragmentBytes(&u, length: MemoryLayout<Uniforms>.stride, index: 1)
            enc.drawPrimitives(type: .triangle, vertexStart: 0, vertexCount: meshDoor.vertexCount)
        }

        // 2. Unlit 3D cylindrical billboards
        let rightX = cos(yawRad)
        let rightZ = sin(yawRad)

        drawBillboard(enc: enc, tex: texRoma, cx: world.enemyX, cy: 128.0, cz: world.enemyY,
                      w: 166.0, h: 200.0, rx: rightX, rz: rightZ, vp: vp, light: lightUnlit)

        if world.itemAlive {
            drawBillboard(enc: enc, tex: texPula, cx: world.itemSpriteX, cy: world.itemSpriteY, cz: world.itemSpriteZ,
                          w: 100.0, h: 100.0, rx: rightX, rz: rightZ, vp: vp, light: lightUnlit)
        }

        enc.endEncoding()
        cmdBuf.present(drawable)
        cmdBuf.commit()
    }

    private func drawInstances(enc: MTLRenderCommandEncoder, mesh: Mesh, tex: MTLTexture,
                               instances: [GameWorld.MeshInstance], vp: simd_float4x4, light: SIMD4<Float>) {
        if instances.isEmpty { return }
        enc.setVertexBuffer(mesh.buffer, offset: 0, index: 0)
        enc.setFragmentTexture(tex, index: 0)
        for inst in instances {
            let model = Self.translation(inst.x, 0.0, inst.z)
            var u = Uniforms(mvp: vp * model, model: model, lightPosAndUnlit: light)
            enc.setVertexBytes(&u, length: MemoryLayout<Uniforms>.stride, index: 1)
            enc.setFragmentBytes(&u, length: MemoryLayout<Uniforms>.stride, index: 1)
            enc.drawPrimitives(type: .triangle, vertexStart: 0, vertexCount: mesh.vertexCount)
        }
    }

    private func drawBillboard(enc: MTLRenderCommandEncoder, tex: MTLTexture,
                               cx: Float, cy: Float, cz: Float, w: Float, h: Float,
                               rx: Float, rz: Float, vp: simd_float4x4, light: SIMD4<Float>) {
        let hw = w * 0.5
        let hh = h * 0.5
        let x0 = cx - rx * hw, z0 = cz - rz * hw
        let x1 = cx + rx * hw, z1 = cz + rz * hw
        let yBot = cy - hh
        let yTop = cy + hh

        let verts: [Float] = [
            // px, py, pz, nx, ny, nz, u, v
            x0, yTop, z0, 0, 0, 1, 0, 0,
            x0, yBot, z0, 0, 0, 1, 0, 1,
            x1, yTop, z1, 0, 0, 1, 1, 0,

            x0, yBot, z0, 0, 0, 1, 0, 1,
            x1, yBot, z1, 0, 0, 1, 1, 1,
            x1, yTop, z1, 0, 0, 1, 1, 0
        ]

        enc.setFragmentTexture(tex, index: 0)
        var u = Uniforms(mvp: vp, model: matrix_identity_float4x4, lightPosAndUnlit: light)
        enc.setVertexBytes(verts, length: verts.count * MemoryLayout<Float>.stride, index: 0)
        enc.setVertexBytes(&u, length: MemoryLayout<Uniforms>.stride, index: 1)
        enc.setFragmentBytes(&u, length: MemoryLayout<Uniforms>.stride, index: 1)
        enc.drawPrimitives(type: .triangle, vertexStart: 0, vertexCount: 6)
    }

    // MARK: - Asset Loaders

    private static func loadMesh(device: MTLDevice, name: String) -> Mesh {
        guard let url = Bundle.main.url(forResource: name, withExtension: "mesh", subdirectory: "GameAssets/meshes"),
              let data = try? Data(contentsOf: url) else {
            fatalError("Missing mesh: \(name).mesh")
        }
        var rawWords = [UInt32](repeating: 0, count: data.count / 4)
        _ = rawWords.withUnsafeMutableBytes { dst in
            data.copyBytes(to: dst)
        }
        let vertCount = Int(Int32(bitPattern: UInt32(bigEndian: rawWords[0])))
        let floatCount = vertCount * 8
        var floats = [Float](repeating: 0, count: floatCount)
        for i in 0..<floatCount {
            floats[i] = Float(bitPattern: UInt32(bigEndian: rawWords[1 + i]))
        }
        let buf = device.makeBuffer(bytes: floats, length: floatCount * MemoryLayout<Float>.stride, options: [])!
        return Mesh(buffer: buf, vertexCount: vertCount)
    }

    private static func loadTexture(loader: MTKTextureLoader, name: String) -> MTLTexture {
        guard let url = Bundle.main.url(forResource: name, withExtension: "png", subdirectory: "GameAssets/textures") else {
            fatalError("Missing texture: \(name).png")
        }
        let opts: [MTKTextureLoader.Option: Any] = [
            .SRGB: false,
            .origin: MTKTextureLoader.Origin.topLeft,
            .textureUsage: MTLTextureUsage.shaderRead.rawValue
        ]
        do {
            return try loader.newTexture(URL: url, options: opts)
        } catch {
            fatalError("Failed to load texture \(name): \(error)")
        }
    }

    // MARK: - Matrix Math (Right-handed, Metal NDC z in [0, 1])

    private static func perspectiveRH(fovyRad: Float, aspect: Float, near: Float, far: Float) -> simd_float4x4 {
        let ys = 1.0 / tan(fovyRad * 0.5)
        let xs = ys / aspect
        let zs = far / (near - far)
        return simd_float4x4(columns: (
            SIMD4<Float>(xs, 0, 0, 0),
            SIMD4<Float>(0, ys, 0, 0),
            SIMD4<Float>(0, 0, zs, -1),
            SIMD4<Float>(0, 0, near * zs, 0)
        ))
    }

    private static func translation(_ x: Float, _ y: Float, _ z: Float) -> simd_float4x4 {
        return simd_float4x4(columns: (
            SIMD4<Float>(1, 0, 0, 0),
            SIMD4<Float>(0, 1, 0, 0),
            SIMD4<Float>(0, 0, 1, 0),
            SIMD4<Float>(x, y, z, 1)
        ))
    }

    private static func rotationY(_ rad: Float) -> simd_float4x4 {
        let c = cos(rad)
        let s = sin(rad)
        return simd_float4x4(columns: (
            SIMD4<Float>(c, 0, -s, 0),
            SIMD4<Float>(0, 1, 0, 0),
            SIMD4<Float>(s, 0, c, 0),
            SIMD4<Float>(0, 0, 0, 1)
        ))
    }
}
