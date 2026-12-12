# Echo Dot crumpet (C78MP8) hacking — state of play

Captured 2026-12-04. This scene is moving weekly; verify before acting.

## Device facts
- Nic owns a crumpet: Echo Dot 3rd gen refresh, model C78MP8, DSN prefix `G8M1` (G8M11W090215069L). Serial family matches documented crumpet units (G8M11M on a white C78MP8, ebay listing evidence; G0911x prefixes also crumpet).
- Crumpet = NAND flash (no eMMC), MT8516/MT8167, no USB port — data lines on test pads (TM3/TM4/TM5), case opening + solder/pogo required at least once.
- donut (D9N29T, 2018) is the fully-supported cousin: firebreak unlock + TECHO5/echo-dot-assist/LineageOS. crumpet images must NOT be flashed with donut images.

## The breakthrough (Nov 2026, echo-dot-assist issue #135)
- 2026-11-13 FixupElectronik: full NAND backup + persistent bootloader unlock on crumpet. Path: Kamakiri BROM → patched preloader in RAM → write downgraded vulnerable **2021 preloader** into brhgptpl blocks + patched LK (skips boot verification, verifiedbootstate=yellow). Volume-Up at power-on = "PWNED" preloader accepting unsigned DA; Volume-Down = recovery. Restore to stock tested.
- 2026-11-14 NotNBR: independent persistent **root** via the 2022-03 preloader (2c5287d-20220323_062523) — different bug, tee1 container wrapper field manipulation.
- 2026-11-15 FixupElectronik: crumpet running as **full HA voice satellite** — rooted, adapted echo-dot-assist/hassmic, ESPHome API, microWakeWord local wake word, mic+speaker working, Alexa/OTA/adb off. `system` is read-only squashfs on NAND — main port difference vs donut.
- 2026-11-28 Payton1394/echo-dot-crumpet-root: full 501.5 MiB NAND read documented (read-only so far).
- 2026-12-02 den4ikmega/crumpet-da-recovery: alpha logical-NAND backup/restore tool; restored a damaged tee2 on one unit → boot completed. Requires BROM entry, pinned mtkclient 118a000, device-specific EMI config.

## Key caveats
- **Preloader version is the pivotal unknown.** 2023 preloader (20231103_072325) does not expose BROM the same way; most units that have been online+updated run it. FixupElectronik's unit shipped with it and was still cracked, but details are in the issue thread, not yet distilled.
- Hardware variance across units: 3 NAND parts seen (Micron MT29F4G08ABAFA, Toshiba/Kioxia TC58NVG2S0H TSOP + BGA), 2 DRAM parts. All tooling is single-unit validated.
- Not packaged for end users — everything is issue-tracker/alpha stage. baudneo (hassmic) is aware and pulling it toward release. Watch: https://github.com/Gamer92000/echo-dot-assist/issues/135
- R0rt1z2 (amonet) also has his own crumpet exploit "being polished" per XDA (mentioned in issue #135, xdaforums.com/t/4801400 post-90769603).

## Nic's constraints
- Does not want to solder (2026-12-04), but has a Bambu A1 and can print a solderless jig. Community pogo-pin and wires-only USB jigs are donut-designed; crumpet uses the same TM3/TM4/TM5 USB pads, but the holder geometry still needs verification before relying on it. Pressed-on contacts can drop mid-write, and current crumpet write paths carry explicit hard-brick warnings.
- Runs Home Assistant VM on ghost (192.168.1.70:8123) — the end goal (local Assist satellite) fits existing infra.
- Keep the unit offline (no Wi-Fi/Alexa setup) until recon; community unlock guidance warns that Amazon updates can close easier exploit paths.
