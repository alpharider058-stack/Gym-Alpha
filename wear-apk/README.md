# FORMA Wear OS APK

Contenedor Android mínimo para Wear OS que abre la versión circular adaptada de **FORMA**:
`https://alpha-gym-alpha-kappa.vercel.app/wear`

## Cómo compilar y probar sin tener reloj físico
1. Abre **Android Studio** → **Open** → selecciona esta carpeta `wear-apk/`.
2. Espera a que Gradle sincronice.
3. Crea un emulador: **Device Manager** → **Create Device** → **Wear OS** → *Wear OS Large Round* (`454×454`).
4. Pulsa **Run ▶** para compilar e instalar automáticamente en el reloj virtual.
5. Para generar el archivo `.apk`: **Build → Build Bundle(s) / APK(s) → Build APK(s)**.
   - El `.apk` se genera en `app/build/outputs/apk/debug/app-debug.apk`.
6. Para instalarlo en un reloj real por ADB:
   ```bash
   adb connect <IP_DEL_RELOJ>:5555
   adb install -r app/build/outputs/apk/debug/app-debug.apk
   ```

## Cómo vincular con el móvil
1. Abre **FORMA** en el móvil → **Perfil** → **Reloj Wear OS** → **Generar código de vinculación**.
2. Introduce ese código de 6 dígitos en el reloj.
3. A partir de ahí, tus rutinas, entrenos, descanso, sobrecarga progresiva y rangos se sincronizan automáticamente vía **Supabase**.
