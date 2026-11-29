# Microsoft Store Submission Guide — FolioBoard v5.0

This repository is prepared for Windows 10/11 Microsoft Store packaging and Partner Center submission under the **FolioBoard** brand.

## 1. What Is Already Configured
- **App Name & Version:** `FolioBoard` `5.0.0` (`5.0.0.0` in MSIX `AppxManifest.xml`)
- **Hardened CSP & Security:** Explicit Content Security Policy in `src-tauri/tauri.conf.json`
- **File Type Associations:** `.folio` and legacy `.atelier` whiteboard files registered in both Tauri and `src-tauri/msix/AppxManifest.xml`
- **All Required Store Visual Assets:** Generated via `npm run store:assets` into `src-tauri/msix/Assets/` (`StoreLogo`, `Square44x44Logo` + unplated target sizes, `Square71x71Logo`, `Square150x150Logo`, `Wide310x150Logo`, `Square310x310Logo`, `SplashScreen`)
- **In-App Privacy Center & Data Portability:** `StoreComplianceModal` (Full Backup/Restore, Clear Local Data, Privacy Statement, Version Info) + standalone `PRIVACY.md`
- **Automated MSIX Packager:** `npm run store:msix` builds `FolioBoard-5.0.0-x64.msix` using Windows SDK `makeappx.exe`

## 2. Before Uploading to Partner Center
1. **Reserve "FolioBoard" & Copy Product Identity:**
   In [Microsoft Partner Center](https://partner.microsoft.com/dashboard), reserve **FolioBoard**, then open **Product Management -> Product Identity** and update `src-tauri/msix/AppxManifest.xml`:
   - `Identity Name="..."` -> your reserved `Package/Identity/Name`
   - `Identity Publisher="CN=..."` -> your assigned `Package/Identity/Publisher` (e.g., `CN=XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX`)
   - `Properties/PublisherDisplayName` -> your verified Partner Center publisher display name
2. **Rebuild & Pack MSIX:**
   ```powershell
   npm run desktop:build
   npm run store:msix
   ```
   > **Note:** Microsoft Store automatically re-signs uploaded `.msix` packages during certification — you do **not** need a paid third-party Authenticode certificate for Store upload.
3. **Run Windows App Certification Kit (WACK) Locally (Recommended):**
   Launch **Windows App Cert Kit** from the Start menu and validate `FolioBoard-5.0.0-x64.msix` before uploading.
4. **Partner Center Store Listing Details:**
   - **Recommended Listing Title:** `FolioBoard — Infinite Whiteboard for Design, Lessons & Meetings`
   - **Category:** Productivity
   - **Privacy Policy URL:** Host `PRIVACY.md` and paste the HTTPS link.
   - **Restricted Capability Note (`runFullTrust`):** State in Submission Notes: *"FolioBoard is a Tauri/WebView2 Win32 desktop productivity whiteboard application packaged via MSIX Desktop Bridge."*
   - **Age Rating:** Complete IARC questionnaire (All Ages / Everyone; no ads, no gambling, no user-generated public feed).
