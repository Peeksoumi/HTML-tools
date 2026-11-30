# Générateur de QR codes

Lien ou texte, Wi-Fi, contact (vCard), e-mail, téléphone, SMS, position GPS → QR code en PNG, SVG ou copié.
Page autonome : fonctionne hors ligne, rien n'est envoyé à un serveur.

- Encodage : « QRCode for JavaScript » de Kazuhiko Arase (MIT), version fournie par qrcode-terminal 0.12.0, intégrée dans `index.html`.
- Test : `python3 generateur-qrcode/tests/smoke.py` (génère les codes dans Chromium et les relit avec OpenCV).
