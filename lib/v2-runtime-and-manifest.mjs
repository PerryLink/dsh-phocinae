/**
 * Two-tier zero-native runtime selector (v2.0 P0):
 * - Rejects in-process `onnxruntime-node` native C++ bindings.
 * - Default tier: fastpath deterministic rules + `onnxruntime-web` (WASM + SIMD).
 * - Optional high-load tier: isolated Rust/Go static sidecar over UDS/HTTP.
 */
export function selectPhocinaeRuntimeTier({ requestedBackend = 'auto', sidecarAvailable = false } = {}) {
  if (requestedBackend === 'onnxruntime-node') {
    return {
      allowed: false,
      tier: 'rejected',
      reason: 'in_process_onnxruntime_node_prohibited_use_wasm_or_sidecar',
    };
  }
  if (requestedBackend === 'sidecar' || (requestedBackend === 'auto' && sidecarAvailable)) {
    return {
      allowed: true,
      tier: 'isolated-sidecar',
      fastpathRulesEnabled: true,
      slaHintMs: 500,
    };
  }
  return {
    allowed: true,
    tier: 'wasm-simd-default',
    fastpathRulesEnabled: true,
    slaHintMs: 800,
  };
}

/**
 * Verifies `model-manifest.json` SHA-256 digests against actual local weight hashes.
 */
export function verifyModelManifestSha256(manifest, actualDigests) {
  const mismatches = [];
  for (const file of manifest?.files || []) {
    const actual = actualDigests?.[file.name];
    if (!actual) {
      mismatches.push({ file: file.name, reason: 'missing_file' });
    } else if (actual.toLowerCase() !== String(file.sha256).toLowerCase()) {
      mismatches.push({ file: file.name, reason: 'sha256_mismatch' });
    }
  }
  return { verified: mismatches.length === 0, mismatches };
}

/**
 * INT8 vs FP32 quantization regression gate: blocks release if false-accept rate degrades
 * beyond `maxDelta`.
 */
export function checkInt8QuantizationRegression({
  fp32FalseAcceptRate,
  int8FalseAcceptRate,
  maxDelta = 0.01,
}) {
  const delta = int8FalseAcceptRate - fp32FalseAcceptRate;
  return {
    passed: delta <= maxDelta,
    delta: Number(delta.toFixed(4)),
    maxDelta,
  };
}

/**
 * Gray-zone escalation gate (default 0.35 - 0.65 escalates to full LLM).
 */
export function evaluatePhocinaeGrayZone(riskScore, { low = 0.35, high = 0.65 } = {}) {
  if (riskScore < low) return { action: 'allow', escalate: false };
  if (riskScore > high) return { action: 'deny', escalate: false };
  return { action: 'escalate', escalate: true };
}
