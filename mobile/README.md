# Cadena Suministros - Mobile (Repartidor / Tracking)

## Configuración y Ejecución

### 1. Variables de Entorno
Crear archivo `mobile/.env.json` con siguiente estructura:
```json
{
  "API_URL": "http://<IP_TU_PC>:3000/api/v1",
  "SUPABASE_URL": "https://<TU_PROYECTO>.supabase.co",
  "SUPABASE_ANON_KEY": "<TU_SUPABASE_ANON_KEY>"
}
```

*Nota:* 
* Para emulador Android usar IP: `http://10.0.2.2:3000/api/v1`
* Para dispositivo físico usar IP local del PC (ej. `http://192.168.1.5:3000/api/v1`) y verificar que ambos estén conectados a misma red Wi-Fi.

### 2. Ejecutar Aplicación
```bash
# Limpiar e instalar dependencias
flutter clean
flutter pub get

# Ejecutar con variables de entorno
flutter run --dart-define-from-file=.env.json
```

## Solución de Problemas (No Route to Host)
Si dispositivo físico no conecta a backend de PC:

1. **Firewall Windows:** Permitir puerto 3000 (PowerShell como Administrador):
   ```powershell
   New-NetFirewallRule -DisplayName "Backend Express" -Direction Inbound -Action Allow -Protocol TCP -LocalPort 3000
   ```
2. **Red Móvil:** Desactivar datos móviles en celular para forzar tráfico por Wi-Fi.
3. **VPN:** Desactivar VPNs activas en PC y celular.
