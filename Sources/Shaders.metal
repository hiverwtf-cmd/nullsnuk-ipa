#include <metal_stdlib>
using namespace metal;

struct VertexIn {
    float3 pos  [[attribute(0)]];
    float3 norm [[attribute(1)]];
    float2 uv   [[attribute(2)]];
};

struct Uniforms {
    float4x4 mvp;
    float4x4 model;
    float4 lightPosAndUnlit; // xyz = lightPos, w = unlit (0 or 1)
};

struct VertexOut {
    float4 position [[position]];
    float2 uv;
    float3 worldPos;
    float3 worldNorm;
};

vertex VertexOut vertex_main(VertexIn in [[stage_in]],
                             constant Uniforms &u [[buffer(1)]]) {
    VertexOut out;
    float4 wp = u.model * float4(in.pos, 1.0);
    out.position = u.mvp * float4(in.pos, 1.0);
    out.uv = in.uv;
    out.worldPos = wp.xyz;
    out.worldNorm = in.norm;
    return out;
}

fragment float4 fragment_main(VertexOut in [[stage_in]],
                              constant Uniforms &u [[buffer(1)]],
                              texture2d<float> tex [[texture(0)]],
                              sampler samp [[sampler(0)]]) {
    float4 color = tex.sample(samp, in.uv);
    if (color.a < 0.1) {
        discard_fragment();
    }
    if (u.lightPosAndUnlit.w > 0.5) {
        return color;
    }

    float3 diff = u.lightPosAndUnlit.xyz - in.worldPos;
    float3 diffK = diff * 0.001;
    float atten = 1.0 / max(dot(diffK, diffK), 0.001);
    float3 L = normalize(diff);
    float3 N = normalize(in.worldNorm);
    float ndl = abs(dot(N, L));
    float lit = clamp(0.2 + atten * (0.2 + 0.8 * ndl), 0.2, 1.0);
    return float4(color.rgb * lit, color.a);
}
