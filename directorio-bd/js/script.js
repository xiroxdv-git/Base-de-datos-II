// ==========================================
// 1. ESTADO Y "BASE DE DATOS" LOCAL INDEXADA
// ==========================================
const CLAVE_BD = 'bd_ii_directorio_personas';
const CLAVE_TEMA = 'bd_ii_tema';
const AVATAR_POR_DEFECTO = 'https://cdn-icons-png.flaticon.com/512/847/847969.png';

let baseDatosPersonas = [];
let indicePorPais = new Map();
let modalInstancia = null;
let idEnEdicion = null;

// Referencias al DOM
const formCargar = document.getElementById('form-cargar');
const inputCantidad = document.getElementById('input-cantidad');
const contenedorPersonas = document.getElementById('contenedor-personas');
const filtroNombre = document.getElementById('filtro-nombre');
const filtroPais = document.getElementById('filtro-pais');
const infoBd = document.getElementById('info-bd');
const btnLimpiarBd = document.getElementById('btn-limpiar-bd');
const btnTema = document.getElementById('btn-tema');
const iconoTema = document.getElementById('icono-tema');
const textoTema = document.getElementById('texto-tema');

// Referencias CRUD
const formUsuario = document.getElementById('form-usuario');
const tituloFormUsuario = document.getElementById('titulo-form-usuario');
const btnGuardarUsuario = document.getElementById('btn-guardar-usuario');
const btnCancelarEdicion = document.getElementById('btn-cancelar-edicion');
const inputEditId = document.getElementById('usuario-edit-id');
const inputNombre = document.getElementById('usuario-nombre');
const inputPais = document.getElementById('usuario-pais');
const inputCorreo = document.getElementById('usuario-correo');
const inputTelefono = document.getElementById('usuario-telefono');
const inputCiudad = document.getElementById('usuario-ciudad');
const inputEstado = document.getElementById('usuario-estado');
const inputHandle = document.getElementById('usuario-handle');
const inputFoto = document.getElementById('usuario-foto');

// ==========================================
// 2. MODO OSCURO / CLARO
// ==========================================
function aplicarTema(tema) {
    document.documentElement.setAttribute('data-bs-theme', tema);
    localStorage.setItem(CLAVE_TEMA, tema);

    if (tema === 'dark') {
        iconoTema.className = 'bi bi-sun-fill';
        textoTema.textContent = 'Modo Claro';
    } else {
        iconoTema.className = 'bi bi-moon-fill';
        textoTema.textContent = 'Modo Oscuro';
    }
}

btnTema.addEventListener('click', () => {
    const temaActual = document.documentElement.getAttribute('data-bs-theme') || 'light';
    aplicarTema(temaActual === 'light' ? 'dark' : 'light');
});

// ==========================================
// 3. PERSISTENCIA E ÍNDICES (BASES DE DATOS II)
// ==========================================
function guardarEnBD() {
    localStorage.setItem(CLAVE_BD, JSON.stringify(baseDatosPersonas));
    construirIndices();
}

function cargarDesdeBD() {
    const raw = localStorage.getItem(CLAVE_BD);
    baseDatosPersonas = raw ? JSON.parse(raw) : [];
    construirIndices();
}

function construirIndices() {
    indicePorPais.clear();
    for (const persona of baseDatosPersonas) {
        const pais = persona.pais;
        if (!indicePorPais.has(pais)) {
            indicePorPais.set(pais, []);
        }
        indicePorPais.get(pais).push(persona.id);
    }
    actualizarSelectorPaises();
}

function actualizarSelectorPaises() {
    const seleccionPrevia = filtroPais.value;
    const paisesOrdenados = Array.from(indicePorPais.keys()).sort();

    filtroPais.innerHTML = '<option value="">Todos los países (Sin filtro)</option>';
    for (const pais of paisesOrdenados) {
        const option = document.createElement('option');
        option.value = pais;
        option.textContent = `${pais} (${indicePorPais.get(pais).length})`;
        filtroPais.appendChild(option);
    }

    if (paisesOrdenados.includes(seleccionPrevia)) {
        filtroPais.value = seleccionPrevia;
    }
}

// ==========================================
// 4. OPERACIONES CRUD (CREAR, EDITAR, ELIMINAR)
// ==========================================
function resetearFormularioUsuario() {
    idEnEdicion = null;
    inputEditId.value = '';
    formUsuario.reset();
    tituloFormUsuario.innerHTML = '<i class="bi bi-person-plus-fill text-primary me-1"></i>Registrar Nuevo Usuario';
    btnGuardarUsuario.innerHTML = '<i class="bi bi-check-lg me-1"></i>Guardar usuario';
    btnCancelarEdicion.classList.add('d-none');
}

btnCancelarEdicion.addEventListener('click', resetearFormularioUsuario);

formUsuario.addEventListener('submit', (e) => {
    e.preventDefault();

    const nombreLimpio = inputNombre.value.trim();
    const paisLimpio = inputPais.value.trim();
    const correoLimpio = inputCorreo.value.trim();

    if (!nombreLimpio || !paisLimpio || !correoLimpio) return;

    const handleBase = inputHandle.value.trim().replace(/^@/, '') ||
        nombreLimpio.toLowerCase().replace(/[^a-z0-9]+/g, '.');

    if (idEnEdicion) {
        // UPDATE: Actualizar registro existente por clave primaria
        const idx = baseDatosPersonas.findIndex(p => p.id === idEnEdicion);
        if (idx !== -1) {
            baseDatosPersonas[idx] = {
                ...baseDatosPersonas[idx],
                nombre: nombreLimpio,
                pais: paisLimpio,
                correo: correoLimpio,
                telefono: inputTelefono.value.trim() || 'No registrado',
                ciudad: inputCiudad.value.trim() || 'No especificada',
                estado: inputEstado.value.trim() || 'No especificado',
                usuario: handleBase,
                foto: inputFoto.value.trim() || baseDatosPersonas[idx].foto || AVATAR_POR_DEFECTO
            };
        }
        guardarEnBD();
        ejecutarConsultaFiltrada();
        resetearFormularioUsuario();
    } else {
        // CREATE: Insertar nuevo registro en la BD local
        const nuevoUsuario = {
            id: `USR-${Date.now()}`,
            nombre: nombreLimpio,
            pais: paisLimpio,
            correo: correoLimpio,
            telefono: inputTelefono.value.trim() || 'No registrado',
            ciudad: inputCiudad.value.trim() || 'No especificada',
            estado: inputEstado.value.trim() || 'No especificado',
            usuario: handleBase,
            foto: inputFoto.value.trim() || AVATAR_POR_DEFECTO
        };

        baseDatosPersonas = [nuevoUsuario, ...baseDatosPersonas];
        guardarEnBD();
        ejecutarConsultaFiltrada();
        resetearFormularioUsuario();
    }
});

function iniciarEdicionUsuario(id) {
    const persona = baseDatosPersonas.find(p => p.id === id);
    if (!persona) return;

    // Asegura que el formulario esté visible
    const colapsoEl = document.getElementById('collapse-form-usuario');
    const colapso = bootstrap.Collapse.getOrCreateInstance(colapsoEl, { toggle: false });
    colapso.show();

    idEnEdicion = persona.id;
    inputEditId.value = persona.id;
    inputNombre.value = persona.nombre;
    inputPais.value = persona.pais;
    inputCorreo.value = persona.correo;
    inputTelefono.value = persona.telefono === 'No registrado' ? '' : persona.telefono;
    inputCiudad.value = persona.ciudad === 'No especificada' ? '' : persona.ciudad;
    inputEstado.value = persona.estado === 'No especificado' ? '' : persona.estado;
    inputHandle.value = persona.usuario;
    inputFoto.value = persona.foto === AVATAR_POR_DEFECTO ? '' : persona.foto;

    tituloFormUsuario.innerHTML = `<i class="bi bi-pencil-square text-warning me-1"></i>Editando a: ${persona.nombre} (${persona.id})`;
    btnGuardarUsuario.innerHTML = '<i class="bi bi-arrow-repeat me-1"></i>Actualizar usuario';
    btnCancelarEdicion.classList.remove('d-none');

    formUsuario.scrollIntoView({ behavior: 'smooth', block: 'center' });
    inputNombre.focus();
}

function eliminarUsuario(id) {
    const persona = baseDatosPersonas.find(p => p.id === id);
    if (!persona) return;

    if (confirm(`¿Eliminar a "${persona.nombre}" (${persona.id}) de la base de datos?`)) {
        baseDatosPersonas = baseDatosPersonas.filter(p => p.id !== id);
        if (idEnEdicion === id) {
            resetearFormularioUsuario();
        }
        guardarEnBD();
        ejecutarConsultaFiltrada();
    }
}

// ==========================================
// DESPLEGABLE DEL FORMULARIO CRUD
// ==========================================
const collapseFormEl = document.getElementById('collapse-form-usuario');
const iconoToggleForm = document.getElementById('icono-toggle-form');
const textoToggleForm = document.getElementById('texto-toggle-form');

if (collapseFormEl && iconoToggleForm && textoToggleForm) {
    collapseFormEl.addEventListener('show.bs.collapse', () => {
        iconoToggleForm.className = 'bi bi-chevron-up';
        textoToggleForm.textContent = 'Ocultar formulario';
    });

    collapseFormEl.addEventListener('hide.bs.collapse', () => {
        iconoToggleForm.className = 'bi bi-chevron-down';
        textoToggleForm.textContent = 'Desplegar formulario';
    });
}

// ==========================================
// 5. CONSUMO DE API (randomuser.me)
// ==========================================
async function obtenerPersonasAPI(cantidad) {
    const url = `https://randomuser.me/api/?results=${cantidad}&nat=us,gb,es,mx,ar,co,de,fr,tr,ua`;
    const respuesta = await fetch(url);
    if (!respuesta.ok) {
        throw new Error('No se pudo consultar la API randomuser.me');
    }
    const data = await respuesta.json();

    const timestampBase = Date.now();
    return data.results.map((item, index) => ({
        id: `PER-${timestampBase}-${index + 1}`,
        nombre: `${item.name.first} ${item.name.last}`,
        pais: item.location.country,
        ciudad: item.location.city,
        estado: item.location.state,
        correo: item.email,
        telefono: item.phone,
        usuario: item.login.username,
        foto: item.picture.large
    }));
}

formCargar.addEventListener('submit', async (e) => {
    e.preventDefault();
    const cantidad = parseInt(inputCantidad.value, 10);
    if (isNaN(cantidad) || cantidad < 1) return;

    const btnSubmit = formCargar.querySelector('button[type="submit"]');
    const textoOriginal = btnSubmit.textContent;
    btnSubmit.disabled = true;
    btnSubmit.textContent = 'Cargando...';

    try {
        const nuevasPersonas = await obtenerPersonasAPI(cantidad);
        baseDatosPersonas = [...nuevasPersonas, ...baseDatosPersonas];
        guardarEnBD();
        ejecutarConsultaFiltrada();
    } catch (error) {
        contenedorPersonas.innerHTML = `
            <div class="col-12">
                <div class="alert alert-danger" role="alert">
                    Error al cargar datos: ${error.message}
                </div>
            </div>
        `;
    } finally {
        btnSubmit.disabled = false;
        btnSubmit.textContent = textoOriginal;
    }
});

// ==========================================
// 6. CONSULTA, FILTRO Y RENDERIZADO
// ==========================================
function ejecutarConsultaFiltrada() {
    const inicio = performance.now();
    const texto = filtroNombre.value.trim().toLowerCase();
    const paisSeleccionado = filtroPais.value;

    let candidatos = baseDatosPersonas;

    if (paisSeleccionado && indicePorPais.has(paisSeleccionado)) {
        const idsDelPais = new Set(indicePorPais.get(paisSeleccionado));
        candidatos = baseDatosPersonas.filter(p => idsDelPais.has(p.id));
    }

    const resultados = texto
        ? candidatos.filter(p =>
            p.nombre.toLowerCase().includes(texto) ||
            p.correo.toLowerCase().includes(texto)
          )
        : candidatos;

    const duracionMs = (performance.now() - inicio).toFixed(2);
    infoBd.textContent = `${resultados.length}/${baseDatosPersonas.length} reg. · ${duracionMs} ms`;

    renderizarTarjetas(resultados);
}

function renderizarTarjetas(lista) {
    contenedorPersonas.innerHTML = '';

    if (lista.length === 0) {
        contenedorPersonas.innerHTML = `
            <div class="col-12 text-center py-5">
                <p class="text-muted mb-2">No hay registros que coincidan con la búsqueda.</p>
                <small class="text-muted">Usa "Cargar personas" arriba o registra un nuevo usuario.</small>
            </div>
        `;
        return;
    }

    lista.forEach((persona) => {
        const col = document.createElement('div');
        col.className = 'col-12 col-sm-6 col-md-4 col-lg-3';
        col.innerHTML = `
            <div class="card persona-card h-100 shadow-sm text-center p-3">
                <div class="card-body d-flex flex-column align-items-center justify-content-between">
                    <img 
                        src="${persona.foto}" 
                        alt="${persona.nombre}" 
                        class="rounded-circle avatar-img mb-3"
                    >
                    <h5 class="card-title fw-bold mb-2">${persona.nombre}</h5>
                    <span class="badge rounded-pill bg-primary mb-3">${persona.pais}</span>
                    <div class="d-flex flex-wrap justify-content-center gap-1">
                        <button 
                            type="button" 
                            class="btn btn-outline-secondary btn-sm px-2" 
                            data-accion="detalle"
                            data-id="${persona.id}"
                        >
                            <i class="bi bi-eye me-1"></i>Detalles
                        </button>
                        <button 
                            type="button" 
                            class="btn btn-outline-warning btn-sm px-2" 
                            data-accion="editar"
                            data-id="${persona.id}"
                        >
                            <i class="bi bi-pencil"></i>
                        </button>
                        <button 
                            type="button" 
                            class="btn btn-outline-danger btn-sm px-2" 
                            data-accion="eliminar"
                            data-id="${persona.id}"
                        >
                            <i class="bi bi-trash"></i>
                        </button>
                    </div>
                </div>
            </div>
        `;

        col.querySelector('[data-accion="detalle"]').addEventListener('click', () => abrirModalDetalles(persona.id));
        col.querySelector('[data-accion="editar"]').addEventListener('click', () => iniciarEdicionUsuario(persona.id));
        col.querySelector('[data-accion="eliminar"]').addEventListener('click', () => eliminarUsuario(persona.id));

        contenedorPersonas.appendChild(col);
    });
}

// ==========================================
// 7. VENTANA EMERGENTE (MODAL DE DETALLES)
// ==========================================
function abrirModalDetalles(id) {
    const persona = baseDatosPersonas.find(p => p.id === id);
    if (!persona) return;

    document.getElementById('modalDetallesLabel').textContent = persona.nombre;
    document.getElementById('modal-cuerpo').innerHTML = `
        <div class="text-center mb-3">
            <img src="${persona.foto}" alt="${persona.nombre}" class="rounded-circle avatar-img mb-2">
            <div><span class="badge rounded-pill bg-primary">${persona.pais}</span></div>
        </div>
        <ul class="list-group list-group-flush mb-3 small">
            <li class="list-group-item"><strong>ID (Clave Primaria):</strong> ${persona.id}</li>
            <li class="list-group-item"><strong>Correo:</strong> ${persona.correo}</li>
            <li class="list-group-item"><strong>Teléfono:</strong> ${persona.telefono}</li>
            <li class="list-group-item"><strong>Ubicación:</strong> ${persona.ciudad}, ${persona.estado} (${persona.pais})</li>
            <li class="list-group-item"><strong>Usuario:</strong> @${persona.usuario}</li>
        </ul>
        <details class="small">
            <summary class="text-muted fw-semibold" style="cursor:pointer;">Ver documento JSON (NoSQL)</summary>
            <pre class="bg-body-tertiary p-2 rounded mt-2 mb-0 overflow-auto">${JSON.stringify(persona, null, 2)}</pre>
        </details>
    `;

    if (!modalInstancia) {
        modalInstancia = new bootstrap.Modal(document.getElementById('modalDetalles'));
    }
    modalInstancia.show();
}

// ==========================================
// 8. EVENTOS DE FILTRO, LIMPIEZA E INICIO
// ==========================================
filtroNombre.addEventListener('input', ejecutarConsultaFiltrada);
filtroPais.addEventListener('change', ejecutarConsultaFiltrada);

btnLimpiarBd.addEventListener('click', () => {
    if (baseDatosPersonas.length === 0) return;
    if (confirm('¿Deseas vaciar todos los registros almacenados en la base de datos local?')) {
        baseDatosPersonas = [];
        localStorage.removeItem(CLAVE_BD);
        resetearFormularioUsuario();
        construirIndices();
        ejecutarConsultaFiltrada();
    }
});

// ==========================================
// EXPORTAR BASE DE DATOS A CSV
// ==========================================
function escaparCampoCSV(valor) {
    const texto = String(valor ?? '');
    // Si contiene comas, comillas o saltos de línea, se encierra entre comillas dobles
    if (/[",\n\r]/.test(texto)) {
        return `"${texto.replace(/"/g, '""')}"`;
    }
    return texto;
}

function exportarBaseDatosCSV() {
    if (baseDatosPersonas.length === 0) {
        alert('No hay registros en la base de datos para exportar.');
        return;
    }

    const encabezados = [
        'ID',
        'Nombre',
        'Pais',
        'Ciudad',
        'Estado',
        'Correo',
        'Telefono',
        'Usuario',
        'Foto_URL'
    ];

    const filas = baseDatosPersonas.map(p => [
        escaparCampoCSV(p.id),
        escaparCampoCSV(p.nombre),
        escaparCampoCSV(p.pais),
        escaparCampoCSV(p.ciudad),
        escaparCampoCSV(p.estado),
        escaparCampoCSV(p.correo),
        escaparCampoCSV(p.telefono),
        escaparCampoCSV(p.usuario),
        escaparCampoCSV(p.foto)
    ].join(','));

    // \uFEFF asegura compatibilidad UTF-8 con tildes y eñes en Excel
    const contenidoCSV = '\uFEFF' + [encabezados.join(','), ...filas].join('\r\n');
    const blob = new Blob([contenidoCSV], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const enlace = document.createElement('a');
    const fecha = new Date().toISOString().slice(0, 10);
    enlace.href = url;
    enlace.download = `directorio_personas_${fecha}.csv`;
    document.body.appendChild(enlace);
    enlace.click();
    document.body.removeChild(enlace);
    URL.revokeObjectURL(url);
}
document.getElementById('btn-exportar-csv').addEventListener('click', exportarBaseDatosCSV);

document.addEventListener('DOMContentLoaded', async () => {
    const temaGuardado = localStorage.getItem(CLAVE_TEMA) || 'light';
    aplicarTema(temaGuardado);

    cargarDesdeBD();

    if (baseDatosPersonas.length === 0) {
        try {
            baseDatosPersonas = await obtenerPersonasAPI(6);
            guardarEnBD();
        } catch (err) {
            console.warn('Carga inicial no disponible sin conexión:', err.message);
        }
    }

    ejecutarConsultaFiltrada();
});