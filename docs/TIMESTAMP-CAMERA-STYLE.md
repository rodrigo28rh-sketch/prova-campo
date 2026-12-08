# Prova Campo — Câmera estilo Timestamp Camera

## Objetivo
Replicar a experiência do [Timestamp Camera Free](https://play.google.com/store/apps/details?id=com.jeyluta.timestampcamerafree):
- Preview **dentro do app** (não sai para a câmera do sistema)
- Carimbo **ao vivo** (hora, data, GPS, projeto, RDO)
- No shutter, a foto já sai **com carimbo queimado**
- Foto **nunca se perde** se GPS estiver pendente (marca incompleta)

## Já entregue nesta branch
1. `CameraResultType.DataUrl` — foto volta estável no Android
2. Abrir câmera sem bloquear no GPS (UI)
3. **Registrar evidência sem GPS** — carimbo com “GPS não validado”, `gpsVerified: false`
4. FileProvider templates

## Próximo (preview in-app)
Usar plugin nativo de preview, não só `Camera.getPhoto`:

```bash
npm i @capacitor-community/camera-preview
npx cap sync android
```

Fluxo sugerido:
1. `CameraPreview.start({ position: 'rear', toBack: true })`
2. Overlay HTML do Prova Campo (hora, GPS, projeto) por cima
3. No obturador: `CameraPreview.capture()` → canvas + `drawWatermarkOnCanvas`
4. Salvar evidência como hoje (SHA-256 + manifesto V3)

## APK de teste imediato
`Prova-Campo-v2.5-COM-CARIMBO-LIVRE.apk` — permite registrar com carimbo mesmo sem GPS.

## Fluxo atual no celular (até o preview nativo)
1. (Opcional) Toque **GPS** até ficar verde
2. Toque **Câmera** → abre câmera do sistema
3. Tire a foto → volta ao app
4. Toque no **obturador/registrar** → salva com carimbo
5. Sem GPS: carimbo mostra “GPS não validado” e registro incompleto
