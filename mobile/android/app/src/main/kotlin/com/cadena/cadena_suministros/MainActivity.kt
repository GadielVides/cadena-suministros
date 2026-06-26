package com.cadena.cadena_suministros

import android.app.NotificationChannel
import android.app.NotificationManager
import android.os.Build
import android.os.Bundle
import io.flutter.embedding.android.FlutterActivity

class MainActivity : FlutterActivity() {
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        createNotificationChannels()
    }

    private fun createNotificationChannels() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            val manager = getSystemService(NotificationManager::class.java) ?: return

            manager.createNotificationChannel(
                NotificationChannel(
                    "my_foreground",
                    "Seguimiento GPS",
                    NotificationManager.IMPORTANCE_LOW
                ).apply {
                    description = "Activo mientras se rastrea la ubicación"
                    setShowBadge(false)
                }
            )
        }
    }
}
