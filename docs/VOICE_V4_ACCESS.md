# Voice Studio - Eleven v4 access

- eleven_v4 is available only to authenticated ADM and active franchise profiles. The API rechecks the role at quote and immediately before synthesis; hiding the selector is not the security boundary.
- Franchise: 15 or 30 seconds estimated, at most 300 characters. Franchise reservations remain within the existing shared 20% provider quota and per-franchise allocation.
- ADM: no 30-second ceiling. The provider request limit is 100,000 characters; wallet balance and the existing ElevenLabs subscription quota still apply.
- Other eligible customer profiles continue to use eleven_flash_v2_5; attempts to submit eleven_v4 directly are rejected.
- V4 settings are restricted to stability and similarity_boost; Flash keeps its current settings.
- V4 quote pricing uses a 2x provider-cost multiplier relative to Flash, with the existing 2x margin calculation. Existing IA COIN wallet rules remain in force.
- The deployment flag VOICE_V4_ENABLED defaults to false in the normal pilot config. wrangler.voice-v4-release.toml explicitly enables V4 and active franchise access, while keep_vars=true preserves existing customer allowlists and provider/Firebase secrets. Inventory writes remain disabled.
- Tests use provider mocks only. No ElevenLabs synthesis, IA COIN debit, subscription change, overage activation, secret rotation, or new purchase is performed during QA.
- Franchise's 30-second limit is an estimated speech duration derived from the 150/300-character budgets; the provider does not guarantee exact spoken duration.
