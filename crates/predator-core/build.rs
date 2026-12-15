fn main() {
    // `domain::gate` and `adapters::ene_rgb` read this with `option_env!`.
    // Rebuild whenever it changes so the two can never disagree with a stale
    // artifact. See docs/backend-driver.md#validation-builds.
    println!("cargo:rerun-if-env-changed=PREDATOR_ENE_RGB_VALIDATION");
}
