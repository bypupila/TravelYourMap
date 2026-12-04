# QA de acceso de TravelYourMap

Cuenta de pruebas gratuita, autorizada por el propietario el 4 de diciembre de
2026: `daguilarfeener+travelyourmap-qa@gmail.com`. Registro de 1Password:
**BY PUPILA / TravelYourMap — QA seguridad**. El password generado por
1Password se lee en memoria; no se guarda en el repositorio, logs ni argumentos.

## Ejecutar de nuevo

Requiere Node 24 y la CLI `op` desbloqueada con integración de 1Password.
Desde la raíz del proyecto:

```sh
TRAVEL_QA_ORIGIN='https://travelyourmap.bypupila.com' \
TRAVEL_QA_EMAIL='daguilarfeener+travelyourmap-qa@gmail.com' \
TRAVEL_QA_PASSWORD_REF='op://BY PUPILA/s2pscfxaue43ujgmzmrmyx3tp4/password' \
node scripts/qa-auth.mjs
```

Solo para preparar la cuenta en otro entorno autorizado, agregar `--create`.
El alta normal acepta términos, usa datos sintéticos de QA, desactiva ambos
consentimientos promocionales y conserva el rol `viewer`. No eleva permisos,
modifica contraseñas existentes ni activa planes. Una cuenta ya existente con
credencial inválida provoca fallo de registro; el test no la sobrescribe.

## Preview protegida

La preview tiene protección de Vercel. Se conserva esa protección y se usa un
enlace de acceso temporal de Vercel, guardado como campo oculto
`preview_access_url` en el mismo registro de 1Password. Nunca publicar el enlace.

Para ese entorno, definir `TRAVEL_QA_ORIGIN` con el origen HTTPS exacto de la
preview y agregar:

```sh
TRAVEL_QA_PREVIEW_ACCESS_REF='op://BY PUPILA/s2pscfxaue43ujgmzmrmyx3tp4/preview_access_url'
```

Ese campo debe corresponder al mismo origen que se prueba. Renovar el enlace
desde Vercel cuando expire o cambie el deployment; no desactivar la protección.
El bootstrap valida el destino antes de enviar datos, no sigue redirecciones
externas y mantiene la cookie de hosting separada de las sesiones de la app.
Las llamadas de autenticación rechazan cualquier redirección y toda respuesta
que no sea JSON del origen configurado.

## Cobertura

Quince controles repetibles: denegación de datos privados sin sesión, login,
identidad viewer/cookies HttpOnly+Secure+SameSite, consentimientos privados,
promociones desactivadas, suscripción propia/inactiva, rechazo de APIs admin,
rechazo de escritura directa de rol y del flujo de credenciales creator,
rechazo de sesiones alteradas, logout, denegación posterior al logout, segundo
login y lectura de sesión desde servidor. El alta agrega dos controles; una
preview protegida agrega uno. El proceso cierra la sesión al terminar y no
emite credenciales ni cookies. El código de salida indica fallo ante cualquier
resultado inesperado.

El viewer no permite validar el onboarding y activación de creator, importación
de vídeos, pagos, correo de recuperación ni webhooks pagados. Las verificaciones
de API tampoco sustituyen la revisión visual en móvil/escritorio. No se cargó
tarjeta, contrató plan ni añadió contenido real con esta cuenta.
