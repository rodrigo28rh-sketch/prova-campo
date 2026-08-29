# FileProvider — Prova Campo (Android)

## Problema que isso resolve

- Compartilhamento de PDF/foto via `@capacitor/share`
- Escrita temporária da câmera (quando `resultType: Uri`)
- Grants **temporários** de URI (`FLAG_GRANT_READ/WRITE_URI_PERMISSION`)

A captura principal agora usa `CameraResultType.DataUrl` e **não depende** de FileProvider para ler a foto. O FileProvider continua obrigatório para **Share** e caminhos em cache.

## Passos após gerar o projeto Android

```bash
npm run build
npx cap sync android
```

1. Copie `android-templates/file_paths.xml` para:
   `android/app/src/main/res/xml/file_paths.xml`

2. No `AndroidManifest.xml`, dentro de `<application>`:

```xml
<provider
    android:name="androidx.core.content.FileProvider"
    android:authorities="${applicationId}.fileprovider"
    android:exported="false"
    android:grantUriPermissions="true">
    <meta-data
        android:name="android.support.FILE_PROVIDER_PATHS"
        android:resource="@xml/file_paths" />
</provider>
```

3. Permissões recomendadas:

```xml
<uses-permission android:name="android.permission.CAMERA" />
<uses-feature android:name="android.hardware.camera" android:required="false" />

<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />

<uses-permission android:name="android.permission.READ_EXTERNAL_STORAGE" android:maxSdkVersion="32" />
<uses-permission android:name="android.permission.WRITE_EXTERNAL_STORAGE" android:maxSdkVersion="28" />
<uses-permission android:name="android.permission.READ_MEDIA_IMAGES" />

<queries>
    <intent>
        <action android:name="android.media.action.IMAGE_CAPTURE" />
    </intent>
    <intent>
        <action android:name="android.intent.action.SEND" />
        <data android:mimeType="*/*" />
    </intent>
</queries>
```

## grantUriPermissions temporários

- `grantUriPermissions="true"` **não** dá acesso permanente a outros apps.
- Só permite que o sistema conceda URI **temporária** quando o app dispara um Intent com `FLAG_GRANT_READ_URI_PERMISSION` / `FLAG_GRANT_WRITE_URI_PERMISSION`.
- O plugin `@capacitor/share` e a Camera nativa já aplicam essas flags.
- A permissão expira quando o app destino fecha / o grant não é persistido.

## Authority

Deve bater com o `appId` do `capacitor.config.json`:

`br.com.r7engenharia.provacampo.fileprovider`
