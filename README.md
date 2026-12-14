# NULL SNUK — iOS Port (Swift + Metal)

Нативный iOS-порт (iOS 13.0+, ARM64, Metal) с оригинальной 3D-геометрией, текстурами, освещением, музыкой, быстрым бегом и мгновенным вылетом при касании Снюка в погоне.

## Как получить готовый `.ipa` за 2 минуты (без Mac)

1. Создай любой репозиторий на [GitHub](https://github.com/new) (можно приватный).
2. Залей **содержимое папки `ios_port`** в корень этого репозитория (чтобы в корне лежали `project.yml`, `Sources/`, `Resources/` и `.github/workflows/build-ipa.yml`):
   ```bash
   cd ios_port
   git init
   git add .
   git commit -m "NULL SNUK iOS port"
   git branch -M main
   git remote add origin https://github.com/<ТВОЙ_НИК>/<РЕПО>.git
   git push -u origin main
   ```
3. Открой вкладку **Actions** в репозитории → дождись зелёной галочки у workflow **Build NULL SNUK iOS IPA** (~2 минуты) → скачай артефакт **`NULL_SNUK_iOS`** (внутри лежит `NULL_SNUK_iOS.ipa`).
4. Установи `NULL_SNUK_iOS.ipa` на iPhone/iPad через **Sideloadly**, **AltStore**, **SideStore** или **TrollStore**.

holy videcoded
