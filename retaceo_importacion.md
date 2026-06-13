# Retaceo de Importación 

---

## 1. Proceso Completo de Importación

### a) Negociación y Compra
- Se emite una **Orden de Compra** al proveedor extranjero.
- Se acuerda el **Incoterm** (FOB, CIF, EXW, etc.) — define quién paga qué parte del transporte.
- El proveedor emite la **factura comercial** y el **packing list**.

### b) Embarque y Tránsito
- El proveedor embarca la mercadería.
- Se genera el **Conocimiento de Embarque** (Bill of Lading si es marítimo, AWB si es aéreo).
- Se contrata flete y seguro según el Incoterm acordado.

### c) Llegada y Trámite Aduanal
- La mercadería llega al puerto (Acajutla, La Unión) o aeropuerto/frontera terrestre.
- El **agente aduanal** gestiona el despacho ante la DGA.
- Se presenta la **DUCA** (Declaración Única Centroamericana) ante la DGII/DGA.
- La aduana determina la **clasificación arancelaria (SAC)** de cada producto.

### d) Liquidación de Impuestos
- Se calcula el **Valor CIF** (base imponible para los aranceles).
- Se paga el **DAI** (Derechos Arancelarios de Importación) según el código SAC.
- Se paga el **IVA de importación**: 13% sobre (CIF + DAI).
- Se emite el **Mandamiento de Pago** y se cancela en banco.

### e) Retiro y Transporte Local
- Pagados los impuestos, la aduana autoriza el retiro de la mercadería.
- Se pagan gastos portuarios, almacenaje y handling.
- La mercadería se transporta a bodega.

---

## 2. Aspectos Aduaneros y Fiscales

### Valor de Aduana
Es la base imponible oficial que la aduana usa para calcular los impuestos. Representa el valor de la mercadería puesta en la frontera del país importador.

```
Valor de Aduana (CIF) = FOB + Flete Internacional + Seguro
```

### DAI — Derechos Arancelarios de Importación
Se aplica sobre el Valor CIF. El porcentaje varía según el código SAC del producto (0%, 5%, 10%, 15% o más).

```
DAI = Valor CIF × % arancelario según código SAC
```

> **Nota importante:** En el retaceo se ingresa el **DAI ya calculado** (monto en dólares que aparece en la póliza), no el porcentaje.

### IVA de Importación
Se calcula sobre la suma del CIF más el DAI.

```
IVA importación = (CIF + DAI) × 13%
```

> ⚠️ El IVA de importación es **acreditable como crédito fiscal**, por lo tanto **NO entra al retaceo**.

### Total de Póliza
Gran total de todo lo pagado para nacionalizar la mercadería. Es el comprobante oficial de la importación legalizada.

```
Total Póliza = Valor de Aduana + DAI + IVA importación + otros derechos
```

---

## 3. Qué Gastos Entran al Retaceo

| Concepto de Gasto              | ¿Entra al retaceo? | Razón                     |
|--------------------------------|--------------------|---------------------------|
| Flete internacional            | ✅ SÍ              | Costo real                |
| Seguro                         | ✅ SÍ              | Costo real                |
| DAI (monto ya calculado)       | ✅ SÍ              | Costo no recuperable      |
| Honorarios agente aduanal      | ✅ SÍ              | Costo real                |
| Almacenaje / handling portuario| ✅ SÍ              | Costo real                |
| Transporte local a bodega      | ✅ SÍ              | Costo real                |
| IVA de importación             | ❌ NO              | Se acredita como CF       |

---

## 4. Cálculo del Retaceo

### Fórmulas

```
Factor de Retaceo   = Σ gastos adicionales / Valor FOB total
Costo unitario real = FOB unitario × (1 + Factor)
```

### Ejemplo Numérico

**Productos:**

| Producto    | Cantidad | FOB Unitario | FOB Total  |
|-------------|----------|--------------|------------|
| Rodamiento A| 100 unid.| $5.00        | $500.00    |
| Rodamiento B| 50 unid. | $20.00       | $1,000.00  |
| Rodamiento C| 20 unid. | $50.00       | $1,000.00  |
| **TOTAL**   |          |              | **$2,500.00** |

**Gastos adicionales:**

| Concepto                  | Monto     |
|---------------------------|-----------|
| Flete internacional       | $300.00   |
| Seguro                    | $25.00    |
| DAI (monto de la póliza)  | $282.50   |
| Honorarios agente aduanal | $150.00   |
| Almacenaje y handling     | $80.00    |
| Transporte local          | $60.00    |
| **TOTAL GASTOS**          | **$897.50** |

**Paso 1 — Factor de Retaceo:**

```
Factor = $897.50 / $2,500.00 = 0.359
```

Por cada dólar de producto, hay $0.359 de gastos asociados.

**Paso 2 — Asignar gastos y obtener costo de entrada:**

| Producto    | FOB Total  | Gasto Asignado        | Costo Total Entrada |
|-------------|------------|-----------------------|---------------------|
| Rodamiento A| $500.00    | $500 × 0.359 = $179.50| $679.50             |
| Rodamiento B| $1,000.00  | $1,000 × 0.359 = $359.00| $1,359.00         |
| Rodamiento C| $1,000.00  | $1,000 × 0.359 = $359.00| $1,359.00         |
| **TOTAL**   | **$2,500.00**| **$897.50**         | **$3,397.50**       |

**Paso 3 — Costo unitario de entrada:**

| Producto    | Costo Total | Cantidad | FOB Unitario | Costo Unitario Entrada |
|-------------|-------------|----------|--------------|------------------------|
| Rodamiento A| $679.50     | 100      | $5.00        | **$6.795**             |
| Rodamiento B| $1,359.00   | 50       | $20.00       | **$27.18**             |
| Rodamiento C| $1,359.00   | 20       | $50.00       | **$67.95**             |

---

## 5. Efecto en el Precio de Venta y Márgenes

### Caso A — Precio calculado sobre el costo (markup)

```
Precio de venta = Costo unitario entrada × (1 + % margen)
```

Ejemplo con 40% de margen sobre el Rodamiento A:

```
Sin retaceo:  $5.00  × 1.40 = $7.00
Con retaceo:  $6.795 × 1.40 = $9.51
```

El precio sube automáticamente para mantener el margen deseado.

### Caso B — Precio fijo o de lista

El precio no cambia, pero el margen real se reduce:

| Concepto       | Sin retaceo | Con retaceo |
|----------------|-------------|-------------|
| Precio de venta| $7.00       | $7.00       |
| Costo real     | $5.00       | $6.795      |
| Utilidad bruta | $2.00       | $0.205      |
| **Margen real**| **28.6%**   | **2.9%**    |

> Sin retacear se puede creer que hay 28% de margen cuando en realidad es casi nada.

### Precio Mínimo de Venta

```
Precio mínimo = Costo unitario entrada × (1 + margen mínimo aceptable)
```

---

## 6. Resumen del Flujo

```
Compra → Embarque → Llegada a aduana
       → DUCA → Pago DAI (monto calculado) + IVA
       → Retiro → Gastos portuarios + transporte
       → Bodega
              ↓
         RETACEO
         Factor = Σ gastos (sin IVA) / FOB total
         Costo entrada = FOB unitario × (1 + Factor)
              ↓
         Precio de venta = Costo entrada × (1 + margen)
```

El retaceo convierte el precio del catálogo del proveedor en el **costo real puesto en bodega**, que es la única base válida para calcular márgenes y precios de venta rentables.
