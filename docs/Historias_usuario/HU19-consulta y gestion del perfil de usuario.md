HU-19 - Consulta y gestión del perfil de usuario
------------------------------------------------

**Prioridad:** Alta. Permite a los usuarios autenticados gestionar sus datos personales, direcciones de despacho, información de garantía e historial de pedidos según su rol.

**Referencias:** RF-08, RF-09; RNF-01, RNF-02; CU-08 (Gestión y consulta del perfil de usuario).

| **Como** | **Quiero** | **Para** |
| --- | --- | --- |
| Cliente registrado o Administrador de BikeStore | consultar y actualizar mi información de perfil, datos personales y direcciones de envío | mantener mis datos de despacho al día, consultar el estado de mi cuenta y gestionar la información según mi rol |

#### **Puntos de historia**

| **UX** | **Diseñador** | **Front** | **Back** | **Puntos totales** |
| ---: | ---: | ---: | ---: | ---: |
| 2 | 3 | 5 | 3 | 13 |

### **INVEST**

| **I** | **N** | **V** | **E** | **S** | **T** |
| --- | --- | --- | --- | --- | --- |
| Independiente: requiere sesión activa de Cliente o Administrador; no depende de la consulta del catálogo ni del flujo de compra | Negociable: la distribución de los bloques visuales (datos personales, garantía, pedidos recientes) se ajusta durante la maquetación | Valiosa: permite al usuario mantener sus datos actualizados para agilizar los envíos y consultar el respaldo de su cuenta | Estimable: el flujo está definido en el CU-08 y requiere la vista de perfil y APIs de actualización por rol | Pequeña: se limita a la consulta y actualización de la información del perfil del usuario | Testeable: se verifica autenticando un cliente, un administrador o un usuario con sesión no válida |

### **Criterios de Aceptación**

**Visualización del perfil** _(RF-08; CU-08 pasos 1-3)_

* Al acceder a la vista de perfil, el sistema debe validar en la base de datos la autenticación y el rol del usuario.
* El sistema debe mostrar la página de perfil con:

**Encabezado:** Iniciales, Nombre completo, Correo electrónico, Teléfono móvil, Estatus (ej. Cliente Registrado, Activo, Cliente Preferencial) y botón "EDITAR PERFIL".

**Información Personal:** Nombre completo, Correo electrónico, Documento de identidad / C.C. y Teléfono móvil / WhatsApp.

**Dirección de Entrega y Despachos:** Departamento, Ciudad / Municipio, Dirección principal y Barrio / Apartamento / Indicaciones de entrega.

**Garantía BikeStore:** Información sobre facturación electrónica DIAN vinculada, despachos asegurados a nivel nacional e historial sincronizado en tiempo real.

**Mis Pedidos Recientes:** Contador y resumen del historial de pedidos del usuario.

**Visualización según Rol** _(CU-08 paso 4)_

**Cliente registrado:** El sistema muestra su información personal, datos de despacho, estado de garantía BikeStore y el bloque con sus pedidos recientes.

**Administrador:** Además de su información personal y de contacto, el sistema debe habilitar el acceso directo al panel de control administrativo y gestión global de la plataforma.

**Edición del perfil** _(RF-09; CU-08 paso 5)_

* Al presionar el botón "EDITAR PERFIL", el sistema debe habilitar la modificación de los campos editables (teléfono, departamento, ciudad, dirección principal y barrio/indicaciones de entrega) y guardar las modificaciones tras la validación de formato.

**Acceso restringido a visitantes** _(CU-08 flujo alterno 1.1)_

* El sistema no debe permitir el acceso a usuarios no autenticados (visitantes).
* Si un visitante intenta ingresar a la ruta del perfil, el sistema debe redirigirlo a la vista de inicio de sesión con un mensaje informativo.

**Requisitos no funcionales aplicables**

* La interfaz debe ser clara y consistente con la línea visual de BikeStore (RNF-01) y adaptarse a computadores, tabletas y dispositivos móviles (RNF-02).

### Escenarios Gherkin

**Característica:** Consulta y gestión del perfil de usuario en el aplicativo web BikeStore

| **Escenario 1** | **Consulta exitosa del perfil por un Cliente** |
| --- | --- |
| **Dado que** | el Cliente ha iniciado sesión y selecciona la opción de "Cuenta" |
| **Cuando** | el sistema carga la vista de perfil |
| **Entonces** | muestra su información personal, dirección de entrega, detalles de garantía BikeStore y la lista de pedidos recientes |

| **Escenario 2** | **Consulta del perfil por un Administrador** |
| --- | --- |
| **Dado que** | el Administrador ha iniciado sesión en la plataforma |
| **Cuando** | accede a la vista de perfil |
| **Entonces** | el sistema muestra sus datos de credencial, estado activo y el acceso a las funciones administrativas del sistema |

| **Escenario 3** | **Edición exitosa de la dirección de despacho** |
| --- | --- |
| **Dado que** | el usuario autenticado presiona el botón "EDITAR PERFIL" |

| **Cuando** | modifica la dirección principal o teléfono y presiona guardar |   
| **Entonces** | el sistema actualiza la base de datos y muestra los nuevos datos en modo de visualización

| **Escenario 4** | **Intento de acceso por un visitante no autenticado** |
| --- | --- |
| **Dado que** | un usuario visitante no ha iniciado sesión |
| **Cuando** | intenta ingresar directamente a la URL del perfil `/mi-perfil` |
| **Entonces** | el sistema bloquea el acceso y lo redirige al formulario de inicio de sesión |

### Definition of Done (DoD)

* Vista del perfil de usuario implementada en el frontend acorde al diseño
* El perfil muestra la información personal, dirección de despacho, bloque de garantía y pedidos recientes
* Funcionalidad de edición de perfil activa y validada en backend y frontend
* Control de acceso por token/sesión implementado (acceso permitido a Cliente y Administrador, denegado a visitante)
* Se muestra redirección a inicio de sesión cuando intenta ingresar un usuario sin autenticar
* El perfil se consulta mediante la ruta `/mi-perfil` protegida por middleware de autenticación
* API REST de consulta y actualización de datos de usuario implementada (`GET /api/usuario/perfil` y `PUT /api/usuario/perfil`)
* La interfaz se adapta a computador, tableta y móvil (layout responsivo)
* Pruebas funcionales de los escenarios Gherkin ejecutadas y aprobadas
* Código versionado en GitHub y revisado mediante Pull Request

#### Aprobación del Product Owner

* [ ] Sí
* [ ] No