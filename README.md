# DevSet · Plan de estudio

Cronograma de 40 semanas (120 meets de 3 h) para ir de cero a full stack: HTML → CSS → JavaScript → Git → TypeScript → React → Node → SQL → Next.js.

Hecho con HTML, CSS y JavaScript puros, sin instalar nada.

## Archivos

| Archivo | Qué tiene |
|---|---|
| `index.html` | La estructura de la página |
| `styles.css` | El diseño (colores en las variables del principio) |
| `data.js` | **El plan completo**: fases, semanas, clases y recursos. Editen acá para cambiar el cronograma |
| `app.js` | La lógica: marcar clases, bitácora y guardar el progreso |
| `progreso.json` | El progreso compartido del grupo |

## Publicar gratis en GitHub Pages

1. Crear un repo en GitHub (por ejemplo `plan-de-estudio`) y subir todos estos archivos.
2. En el repo: **Settings → Pages → Source: Deploy from a branch → Branch: `main` / `(root)`** → Save.
3. En 1–2 minutos queda en `https://<usuario-u-org>.github.io/plan-de-estudio/`.

Si crean una organización `devset` en GitHub, pueden poner el repo ahí y los tres tienen acceso.

## Sincronización en tiempo real (recomendado)

Lo que marca uno lo ven los otros dos al instante. Usa **Firebase Realtime Database**, que es gratis para este uso. Lo configura una sola persona:

1. Entrar a [console.firebase.google.com](https://console.firebase.google.com/) y tocar **Crear proyecto** (Analytics se puede desactivar).
2. **Compilación → Realtime Database → Crear base de datos**, elegir **modo bloqueado**.
3. En la pestaña **Reglas**, pegar esto y tocar **Publicar**:
   ```json
   {
     "rules": {
       "grupos": {
         "$clave": {
           ".read": "$clave.length >= 20",
           ".write": "$clave.length >= 20"
         }
       }
     }
   }
   ```
4. Copiar la URL de la base (pestaña **Datos**, termina en `firebaseio.com` o `firebasedatabase.app`).
5. En la web: **Ajustes → Sincronización automática**, pegar la URL, tocar **Generar** para crear la clave y después **Conectar**.
6. Tocar **Copiar link de invitación** y mandárselo por privado a los otros dos. Al abrirlo quedan conectados.

**La clave del grupo funciona como contraseña.** No se guarda en el repo, solo en el navegador de cada uno. No publiquen el link de invitación. Si alguien lo filtra, generen otra clave y vuelvan a mandar el link.

Funciona sin librerías: lee los cambios con `EventSource` y escribe con `fetch` (método PATCH). Está en la sección 9 de `app.js`.

## Respaldo manual (sin Firebase)

- Cada navegador guarda su progreso solo (localStorage).
- **Ajustes → Exportar** descarga `progreso.json`. Reemplacen el `progreso.json` del repo con ese archivo y hagan commit.
- Cuando cualquiera abre la web, se fusiona solo con lo que tenga en su navegador. Gana el cambio más reciente de cada casilla, así que no se pisan.

## Verla en la compu sin publicar

Abrir `index.html` con doble clic funciona, pero no carga `progreso.json`. Para probar todo:

```powershell
python -m http.server 5500
```

y abrir http://localhost:5500.
