import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';

class TrackingScreen extends StatelessWidget {
  const TrackingScreen({super.key});

  static const LatLng _center = LatLng(13.979669, -89.563931);

  @override
  Widget build(BuildContext context) {
    return Stack(
      children: [
        Positioned.fill(
          child: FlutterMap(
            options: const MapOptions(
              initialCenter: _center,
              initialZoom: 15,
              interactionOptions: InteractionOptions(
                flags: InteractiveFlag.all,
              ),
            ),
            children: [
              TileLayer(
                urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                userAgentPackageName: 'com.cadena.cadena_suministros',
                tileProvider: NetworkTileProvider(),
                retinaMode: true,
              ),
            ],
          ),
        ),
      ],
    );
  }
}
