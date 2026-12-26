fn main() {
    // v2.94: the updater's public key comes from the environment at build time (src/updates.rs)
    println!("cargo:rerun-if-env-changed=GIA_UPDATER_PUBKEY");
    tauri_build::build()
}
