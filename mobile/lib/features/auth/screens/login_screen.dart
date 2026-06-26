import 'package:flutter/material.dart';
import 'package:provider/provider.dart';

import '../../../controllers/auth_controller.dart';
import '../../../core/widgets/aurora/aurora_components.dart';

class LoginScreen extends StatefulWidget {
  const LoginScreen({super.key});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  final _formKey = GlobalKey<FormState>();
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  bool _obscurePassword = true;

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthController>();
    final isLight = Theme.of(context).brightness == Brightness.light;

    return AuroraBackground(
      child: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(20),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 460),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  GlassCard(
                    padding: const EdgeInsets.all(28),
                    radius: 32,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        Row(
                          children: [
                            const AuroraInsetIcon(
                              icon: Icons.delivery_dining_rounded,
                              size: 56,
                            ),
                            const SizedBox(width: 16),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'Cadena de Suministros',
                                    style: TextStyle(
                                      fontSize: 22,
                                      fontWeight: FontWeight.w800,
                                      color: isLight ? const Color(0xFF0F0C29) : Colors.white,
                                    ),
                                  ),
                                  const SizedBox(height: 4),
                                  Text(
                                    'Ingreso de repartidor',
                                    style: TextStyle(
                                      fontSize: 13,
                                      color: isLight
                                          ? const Color(0xFF0F0C29).withValues(alpha: 0.58)
                                          : Colors.white.withValues(alpha: 0.42),
                                    ),
                                  ),
                                ],
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 28),
                        Form(
                          key: _formKey,
                          child: Column(
                            children: [
                              _AuroraField(
                                controller: _emailController,
                                label: 'Correo',
                                icon: Icons.mail_outline,
                                keyboardType: TextInputType.emailAddress,
                                validator: (value) {
                                  if (value == null || value.trim().isEmpty) {
                                    return 'Ingresa tu correo';
                                  }
                                  return null;
                                },
                              ),
                              const SizedBox(height: 16),
                              _AuroraField(
                                controller: _passwordController,
                                label: 'Contraseña',
                                icon: Icons.lock_outline,
                                obscureText: _obscurePassword,
                                suffix: IconButton(
                                  onPressed: () {
                                    setState(() => _obscurePassword = !_obscurePassword);
                                  },
                                  icon: Icon(
                                    _obscurePassword ? Icons.visibility_off_outlined : Icons.visibility_outlined,
                                    color: isLight
                                        ? const Color(0xFF0F0C29).withValues(alpha: 0.6)
                                        : Colors.white.withValues(alpha: 0.55),
                                  ),
                                ),
                                validator: (value) {
                                  if (value == null || value.isEmpty) {
                                    return 'Ingresa tu contraseña';
                                  }
                                  return null;
                                },
                              ),
                              const SizedBox(height: 14),
                              if (auth.error != null) ...[
                                GlassCard(
                                  inset: true,
                                  padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
                                  radius: 18,
                                  child: Row(
                                    children: [
                                      const Icon(Icons.error_outline, color: Color(0xFFFF7B7B), size: 18),
                                      const SizedBox(width: 10),
                                      Expanded(
                                        child: Text(
                                          auth.error!,
                                          style: const TextStyle(
                                            color: Color(0xFFFFD9D9),
                                            fontSize: 13,
                                          ),
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                const SizedBox(height: 16),
                              ],
                              AuroraButton(
                                primary: true,
                                loading: auth.isLoading,
                                label: 'Entrar',
                                icon: Icons.arrow_forward_rounded,
                                onPressed: auth.isLoading
                                    ? null
                                    : () async {
                                        if (!_formKey.currentState!.validate()) {
                                          return;
                                        }

                                        await context.read<AuthController>().login(
                                              email: _emailController.text.trim(),
                                              password: _passwordController.text,
                                            );
                                      },
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 18),
                  Text(
                    'Diseño Aurora Neumorphic Glass · Mobile',
                    style: TextStyle(
                      fontSize: 11,
                      letterSpacing: 1.1,
                      color: isLight
                          ? const Color(0xFF0F0C29).withValues(alpha: 0.4)
                          : Colors.white.withValues(alpha: 0.3),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }
}

class _AuroraField extends StatelessWidget {
  const _AuroraField({
    required this.controller,
    required this.label,
    required this.icon,
    this.validator,
    this.keyboardType,
    this.obscureText = false,
    this.suffix,
  });

  final TextEditingController controller;
  final String label;
  final IconData icon;
  final String? Function(String?)? validator;
  final TextInputType? keyboardType;
  final bool obscureText;
  final Widget? suffix;

  @override
  Widget build(BuildContext context) {
    final isLight = Theme.of(context).brightness == Brightness.light;

    return GlassCard(
      inset: true,
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 6),
      radius: 20,
      child: TextFormField(
        controller: controller,
        validator: validator,
        keyboardType: keyboardType,
        obscureText: obscureText,
        style: TextStyle(
          color: isLight ? const Color(0xFF0F0C29) : Colors.white,
          fontSize: 14,
          fontWeight: FontWeight.w500,
        ),
        decoration: InputDecoration(
          border: InputBorder.none,
          icon: Icon(
            icon,
            color: isLight ? const Color(0xFF0F0C29).withValues(alpha: 0.55) : Colors.white.withValues(alpha: 0.52),
          ),
          labelText: label,
          labelStyle: TextStyle(
            color: isLight ? const Color(0xFF0F0C29).withValues(alpha: 0.45) : Colors.white.withValues(alpha: 0.34),
          ),
          suffixIcon: suffix,
        ),
      ),
    );
  }
}

