GATE: Guns & Magic - server pack (Minecraft 1.20.1, Forge 47.4.10)

1. Install Java 17.
2. Run start.sh (Linux) or start.bat (Windows). The first run downloads the
   mods (about 1.2 GB, from CurseForge and Modrinth), installs Forge and then
   stops at the Minecraft EULA.
3. Read https://aka.ms/MinecraftEULA. If you agree, set eula=true in eula.txt.
4. Run the start script again.

Memory is set in user_jvm_args.txt. Players need the normal GATE client pack.
On Fedora the Forge install can fail with "invalid outputs" (its zlib-ng library
changes the checksum). Use a Java 17 that brings its own zlib.
