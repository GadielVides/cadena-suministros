import 'dart:async';
import 'package:flutter/material.dart';
import 'package:flutter_map/flutter_map.dart';
import 'package:latlong2/latlong.dart';
import 'package:geolocator/geolocator.dart';
import '../../../core/network/api_client.dart';
import '../../../services/auth_service.dart';
import '../../../services/viajes_service.dart';
import '../../../models/logistica_model.dart';

class TrackingScreen extends StatefulWidget {
  const TrackingScreen({super.key});

  @override
  State<TrackingScreen> createState() => _TrackingScreenState();
}

class _TrackingScreenState extends State<TrackingScreen> {
  Timer? _timer;
  bool _isLoading = true;
  String? _error;
  
  LatLng? _driverLocation;
  List<LogisticaModel> _pedidos = [];
  List<Map<String, dynamic>> _clientes = [];
  
  dynamic _selectedItem; // LogisticaModel o Map<String, dynamic>
  bool _hasCenteredMap = false;
  
  final MapController _mapController = MapController();
  static const LatLng _defaultCenter = LatLng(13.979669, -89.563931);

  @override
  void initState() {
    super.initState();
    _loadData();
    _timer = Timer.periodic(const Duration(seconds: 10), (_) => _loadData());
  }

  @override
  void dispose() {
    _timer?.cancel();
    _mapController.dispose();
    super.dispose();
  }

  Future<void> _loadData() async {
    debugPrint('TrackingScreen: Starting _loadData...');
    try {
      final user = AuthService.instance.currentUser;
      if (user == null) {
        debugPrint('TrackingScreen ERROR: User is null');
        throw Exception('Usuario no autenticado');
      }
      debugPrint('TrackingScreen: User ID = ${user.idUsuario}');

      // 1. Obtener ubicación del repartidor
      Position? position;
      try {
        final permission = await Geolocator.checkPermission();
        if (permission == LocationPermission.always || permission == LocationPermission.whileInUse) {
          position = await Geolocator.getCurrentPosition();
          debugPrint('TrackingScreen: Driver position: ${position.latitude}, ${position.longitude}');
        } else {
          debugPrint('TrackingScreen: Location permissions not granted: $permission');
        }
      } catch (e) {
        debugPrint('TrackingScreen: Location fetch failed: $e');
      }

      // 2. Obtener entregas del repartidor
      final List<LogisticaModel> deliveries = await ViajesService.instance.getEntregasPendientes(user.idUsuario);
      debugPrint('TrackingScreen: Deliveries fetched count = ${deliveries.length}');

      // 3. Obtener todos los clientes
      final clientsResponse = await ApiClient.instance.client.get<Map<String, dynamic>>('/clientes');
      final clientsList = (clientsResponse.data ?? const {})['data'] as List<dynamic>? ?? const [];
      final clients = clientsList.map((c) => c as Map<String, dynamic>).toList();
      debugPrint('TrackingScreen: Clients fetched count = ${clients.length}');

      if (mounted) {
        setState(() {
          if (position != null) {
            _driverLocation = LatLng(position.latitude, position.longitude);
          }
          _pedidos = deliveries;
          _clientes = clients;
          _error = null;
          _isLoading = false;
        });

        if (_driverLocation != null && !_hasCenteredMap) {
          _hasCenteredMap = true;
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (mounted) {
              try {
                _mapController.move(_driverLocation!, 14.0);
              } catch (_) {}
            }
          });
        }
      }
    } catch (e) {
      debugPrint('TrackingScreen ERROR: $e');
      if (mounted) {
        setState(() {
          _error = e.toString();
          _isLoading = false;
        });
      }
    }
  }

  Widget _buildDetailCard() {
    if (_selectedItem == null) return const SizedBox.shrink();

    String title = '';
    String subtitle = '';
    String detail1 = '';
    String detail2 = '';
    String coordinates = '';
    Color accentColor = Colors.white;

    if (_selectedItem is LogisticaModel) {
      final p = _selectedItem as LogisticaModel;
      title = 'Entrega ${p.pedidoCodigo ?? '#${p.idPedido}'}';
      accentColor = const Color(0xFF6A11CB);
      subtitle = p.estado.toUpperCase();
      detail1 = p.pedidoDireccion ?? 'Sin dirección';
      detail2 = 'Cliente: ${p.clienteNombre ?? ''} ${p.clienteApellido ?? ''}';
      coordinates = 'Lat: ${p.pedidoLatitud?.toStringAsFixed(5)} · Lng: ${p.pedidoLongitud?.toStringAsFixed(5)}';
    } else if (_selectedItem is Map<String, dynamic>) {
      final item = _selectedItem as Map<String, dynamic>;
      final isRepartidor = item['tipo'] == 'repartidor';
      
      if (isRepartidor) {
        title = item['nombre'] ?? 'Repartidor';
        accentColor = const Color(0xFF12C2E9);
        subtitle = 'TU UBICACIÓN';
        detail1 = item['email'] ?? '';
        detail2 = 'Seguimiento GPS activo';
      } else {
        title = '${item['nombre'] ?? ''} ${item['apellido'] ?? ''}';
        accentColor = const Color(0xFF00C853);
        subtitle = (item['sobrenombre'] as String?)?.toUpperCase() ?? 'CLIENTE';
        detail1 = item['direccion'] ?? 'Sin dirección registrada';
        detail2 = item['telefono'] != null ? 'Tel: ${item['telefono']}' : 'Sin teléfono';
      }
      coordinates = 'Lat: ${(item['latitud'] ?? item['lat'] ?? 0.0).toStringAsFixed(5)} · Lng: ${(item['longitud'] ?? item['lng'] ?? 0.0).toStringAsFixed(5)}';
    }

    return Positioned(
      bottom: 20,
      left: 16,
      right: 16,
      child: Container(
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: const Color(0xEE141136),
          borderRadius: BorderRadius.circular(20),
          border: Border.all(
            color: Colors.white.withValues(alpha: 0.12),
            width: 1.5,
          ),
          boxShadow: [
            BoxShadow(
              color: Colors.black.withValues(alpha: 0.5),
              blurRadius: 20,
              offset: const Offset(0, 8),
            ),
          ],
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Expanded(
                  child: Text(
                    title,
                    style: const TextStyle(
                      color: Colors.white,
                      fontSize: 16,
                      fontWeight: FontWeight.bold,
                    ),
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
                const SizedBox(width: 8),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 8,  vertical: 4),
                  decoration: BoxDecoration(
                    color: accentColor.withValues(alpha: 0.2),
                    borderRadius: BorderRadius.circular(6),
                    border: Border.all(
                      color: accentColor.withValues(alpha: 0.4),
                    ),
                  ),
                  child: Text(
                    subtitle,
                    style: TextStyle(
                      color: accentColor,
                      fontSize: 10,
                      fontWeight: FontWeight.bold,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                IconButton(
                  constraints: const BoxConstraints(),
                  padding: EdgeInsets.zero,
                  icon: const Icon(Icons.close, color: Colors.white54, size: 20),
                  onPressed: () {
                    setState(() {
                      _selectedItem = null;
                    });
                  },
                ),
              ],
            ),
            const SizedBox(height: 8),
            Text(
              detail1,
              style: const TextStyle(
                color: Colors.white70,
                fontSize: 14,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              detail2,
              style: const TextStyle(
                color: Colors.white54,
                fontSize: 12,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              coordinates,
              style: const TextStyle(
                color: Colors.white30,
                fontSize: 11,
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final isDark = Theme.of(context).brightness == Brightness.dark;
    final List<Marker> markers = [];

    // 1. Todos los clientes (Green smileys) - Dibujados abajo
    for (final c in _clientes) {
      final lat = double.tryParse(c['latitud']?.toString() ?? '');
      final lon = double.tryParse(c['longitud']?.toString() ?? '');
      if (lat != null && lon != null) {
        markers.add(
          Marker(
            point: LatLng(lat, lon),
            width: 40,
            height: 40,
            child: GestureDetector(
              onTap: () {
                setState(() {
                  _selectedItem = {
                    'tipo': 'cliente',
                    ...c,
                  };
                });
              },
              child: Container(
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: const LinearGradient(
                    colors: [Color(0xFF00C853), Color(0xFF64DD17)],
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                  ),
                  border: Border.all(color: Colors.white.withValues(alpha: 0.95), width: 2),
                  boxShadow: [
                    BoxShadow(
                      color: const Color(0xFF00C853).withValues(alpha: 0.4),
                      blurRadius: 10,
                      spreadRadius: 2,
                    )
                  ],
                ),
                child: const Center(
                  child: Text(
                    '🙂',
                    style: TextStyle(fontSize: 16),
                  ),
                ),
              ),
            ),
          ),
        );
      }
    }

    // 2. Pedidos asignados al repartidor (Purple/Blue parcel) - Dibujados encima de clientes
    for (final p in _pedidos) {
      debugPrint('TrackingScreen: Pedido #${p.idPedido} lat=${p.pedidoLatitud} lon=${p.pedidoLongitud}');
      if (p.pedidoLatitud != null && p.pedidoLongitud != null) {
        markers.add(
          Marker(
            point: LatLng(p.pedidoLatitud!, p.pedidoLongitud!),
            width: 40,
            height: 40,
            child: GestureDetector(
              onTap: () {
                setState(() {
                  _selectedItem = p;
                });
              },
              child: Container(
                decoration: BoxDecoration(
                  shape: BoxShape.circle,
                  gradient: const LinearGradient(
                    colors: [Color(0xFF6A11CB), Color(0xFF2575FC)],
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                  ),
                  border: Border.all(color: Colors.white.withValues(alpha: 0.95), width: 2),
                  boxShadow: [
                    BoxShadow(
                      color: const Color(0xFF6A11CB).withValues(alpha: 0.4),
                      blurRadius: 10,
                      spreadRadius: 2,
                    )
                  ],
                ),
                child: const Center(
                  child: Text(
                    '📦',
                    style: TextStyle(fontSize: 16),
                  ),
                ),
              ),
            ),
          ),
        );
      }
    }

    // 3. Ubicación del repartidor (Cyan/Blue dot) - Dibujado al frente de todo
    if (_driverLocation != null) {
      markers.add(
        Marker(
          point: _driverLocation!,
          width: 30,
          height: 30,
          child: GestureDetector(
            onTap: () {
              setState(() {
                _selectedItem = {
                  'tipo': 'repartidor',
                  'nombre': '${AuthService.instance.currentUser?.nombre ?? ''} ${AuthService.instance.currentUser?.apellido ?? ''}',
                  'email': AuthService.instance.currentUser?.email ?? '',
                  'lat': _driverLocation!.latitude,
                  'lng': _driverLocation!.longitude,
                };
              });
            },
            child: Container(
              decoration: BoxDecoration(
                shape: BoxShape.circle,
                gradient: const LinearGradient(
                  colors: [Color(0xFF12C2E9), Color(0xFF4A00E0)],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                border: Border.all(color: Colors.white.withValues(alpha: 0.9), width: 2),
                boxShadow: [
                  BoxShadow(
                    color: const Color(0xFF12C2E9).withValues(alpha: 0.4),
                    blurRadius: 10,
                    spreadRadius: 2,
                  )
                ],
              ),
            ),
          ),
        ),
      );
    }

    return Stack(
      children: [
        Positioned.fill(
          child: FlutterMap(
            key: const ValueKey('mapa-static'),
            mapController: _mapController,
            options: MapOptions(
              initialCenter: _driverLocation ?? _defaultCenter,
              initialZoom: 14,
              interactionOptions: const InteractionOptions(
                flags: InteractiveFlag.all,
              ),
            ),
            children: [
              if (isDark)
                ColorFiltered(
                  colorFilter: const ColorFilter.matrix(<double>[
                    -0.9,  0.0,  0.0,  0.0, 230.0,
                     0.0, -0.9,  0.0,  0.0, 230.0,
                     0.0,  0.0, -0.9,  0.0, 255.0,
                     0.0,  0.0,  0.0,  1.0,   0.0,
                  ]),
                  child: TileLayer(
                    urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                    userAgentPackageName: 'com.cadena.cadena_suministros',
                    tileProvider: NetworkTileProvider(),
                    retinaMode: true,
                  ),
                )
              else
                TileLayer(
                  urlTemplate: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png',
                  userAgentPackageName: 'com.cadena.cadena_suministros',
                  tileProvider: NetworkTileProvider(),
                  retinaMode: true,
                ),
              MarkerLayer(markers: markers),
            ],
          ),
        ),
        if (_isLoading)
          const Positioned(
            top: 24,
            right: 24,
            child: SizedBox(
              width: 20,
              height: 20,
              child: CircularProgressIndicator(
                strokeWidth: 2,
                valueColor: AlwaysStoppedAnimation<Color>(Color(0xFF12C2E9)),
              ),
            ),
          ),
        if (_error != null)
          Positioned(
            top: 24,
            left: 16,
            right: 16,
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 16,  vertical: 10),
              decoration: BoxDecoration(
                color: Colors.redAccent.withValues(alpha: 0.9),
                borderRadius: BorderRadius.circular(10),
              ),
              child: Text(
                'Error: $_error',
                style: const TextStyle(color: Colors.white, fontSize: 12),
              ),
            ),
          ),
        _buildDetailCard(),
      ],
    );
  }
}
