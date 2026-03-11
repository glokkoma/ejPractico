// mapa centrado en malaga
const map = L.map('map').setView([36.7213, -4.4214], 14);

L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
    maxZoom: 19,
    attribution: 'OpenStreetMap'
}).addTo(map);

// LOCALSTORAGE: Esto hace que los favoritos nunca se borren aunque apagues el PC
let favoritos = JSON.parse(localStorage.getItem('monumentos_favs')) || [];
let datosLista = [];

// SESSIONSTORAGE: Para que si pulsamos F5 (recargar) no nos pida login otra vez
let isLoggedIn = sessionStorage.getItem('isLoggedIn') === 'true';

async function cargarDatos() {
    try {
        const res = await fetch('/api/monumentos');
        const data = await res.json();
        
        datosLista = data.features;

        L.geoJSON(data, {
            onEachFeature: function(feature, layer) {
                // bindPopup ahora usa una función para generarse en el momento del clic.
                // Así sabe si en ese instante estamos logueados o no.
                layer.bindPopup(function() {
                    const p = feature.properties;
                    
                    const nombre = p.NOMBRE || p.nombre || p.TITULO || p.titulo || p.Name || p.name || "Sin nombre";
                    const direccion = p.DIRECCION || p.direccion || p.ADDRESS || p.address || p.VIA || p.via || "No disponible";
                    const tipo = p.TIPO || p.tipo || p.CATEGORIA || p.categoria || "Desconocido";
                    
                    const nombreEscapado = nombre.replace(/'/g, "\\'");

                    // Si NO hay login, la variable del boton se queda vacía
                    let botonMapa = '';
                    if (isLoggedIn) {
                        botonMapa = `
                            <button class="btn btn-sm btn-outline-secondary w-100 mt-2" onclick="addFav('${nombreEscapado}')">
                                Añadir a Favoritos
                            </button>
                        `;
                    }

                    return `
                        <div class="p-1"> <h6 class="fw-bold mb-2">${nombre}</h6>
                            <p class="mb-2" style="font-size: 0.85rem; line-height: 1.4;">
                                <span>Tipo:</span> ${tipo}<br>
                                <span>Dirección:</span> ${direccion}
                            </p>
                            ${botonMapa}
                        </div>
                    `;
                });
            }
        }).addTo(map);

        pintarLista();
    } catch (e) {
        console.log("fallo al cargar el json", e);
    }
}

// mover el mapa al hacer click con zoom maximo
window.centrarMapa = function(lat, lng) {
    map.flyTo([lat, lng], 19);
};

window.addFav = function(nombre) {
    if (!favoritos.includes(nombre)) {
        favoritos.push(nombre);
        localStorage.setItem('monumentos_favs', JSON.stringify(favoritos));
        pintarLista(); 
    }
};

window.quitarFav = function(nombre) {
    favoritos = favoritos.filter(f => f !== nombre);
    localStorage.setItem('monumentos_favs', JSON.stringify(favoritos));
    pintarLista();
};

function pintarLista() {
    const lista = document.getElementById('lista-monumentos');
    lista.innerHTML = '';
    
    if (datosLista.length === 0) {
        lista.innerHTML = '<li class="list-group-item text-muted text-center p-4">Cero datos</li>';
        return;
    }

    let htmlLista = '';

    datosLista.forEach(feat => {
        const p = feat.properties;
        const nombre = p.NOMBRE || p.nombre || p.TITULO || p.titulo || p.Name || p.name || p.ID || "Sin nombre";
        const direccion = p.DIRECCION || p.direccion || p.ADDRESS || p.address || p.VIA || p.via || "Direccion no disponible";
        
        const coords = feat.geometry.coordinates;
        const lat = coords[1];
        const lng = coords[0];
        
        const esFav = favoritos.includes(nombre);
        
        const iconoCorazon = esFav ? 'fa-solid' : 'fa-regular';
        const accionBoton = esFav ? 'quitarFav' : 'addFav';
        const nombreEscapado = nombre.replace(/'/g, "\\'");

        let botonLista = '';
        if (isLoggedIn) {
            botonLista = `
                <button class="btn btn-sm btn-fav rounded px-2 py-1" onclick="${accionBoton}('${nombreEscapado}')">
                    <i class="${iconoCorazon} fa-heart"></i>
                </button>
            `;
        }

        htmlLista += `
            <li class="list-group-item d-flex flex-column align-items-start py-3">
                <span class="nombre-monumento fw-bold mb-1" onclick="centrarMapa(${lat}, ${lng})">${nombre}</span>
                <small class="text-muted mb-2">${direccion}</small>
                ${botonLista}
            </li>
        `;
    });
    
    lista.innerHTML = htmlLista;
}

// Función centralizada para cambiar el botón de cabecera entre Login y Logout
function actualizarEstadoLogin() {
    const btnLogin = document.getElementById('btn-login');

    if (isLoggedIn) {
        // Modo LOGUEADO
        btnLogin.textContent = 'Logout';
        btnLogin.removeAttribute('data-bs-toggle');
        btnLogin.removeAttribute('data-bs-target');
        
        btnLogin.onclick = function() {
            // Acciones al hacer LOGOUT
            isLoggedIn = false;
            sessionStorage.setItem('isLoggedIn', 'false');
            
            // Volvemos a pintar la vista sin botones
            pintarLista();
            map.closePopup(); // Cierra el globo del mapa por si estaba abierto
            
            actualizarEstadoLogin(); // Actualizar cabecera
        };
    } else {
        // Modo DESLOGUEADO
        btnLogin.textContent = 'Login';
        btnLogin.setAttribute('data-bs-toggle', 'modal');
        btnLogin.setAttribute('data-bs-target', '#loginModal');
        btnLogin.onclick = null; 
    }
}

// parte del login
document.getElementById('btn-aceptar-login').addEventListener('click', () => {
    const user = document.getElementById('input-user').value;
    const pass = document.getElementById('input-pass').value;

    const modalLoginEl = document.getElementById('loginModal');
    const modalLogin = bootstrap.Modal.getInstance(modalLoginEl);

    if (user === 'admin' && pass === '1234') {
        if (modalLogin) modalLogin.hide();
        
        document.getElementById('input-user').value = '';
        document.getElementById('input-pass').value = '';
        
        const modalSuccess = new bootstrap.Modal(document.getElementById('modalSuccess'));
        modalSuccess.show();

        // Guardamos estado
        isLoggedIn = true;
        sessionStorage.setItem('isLoggedIn', 'true');

        //  Refrescamos toda la vista para que salgan los corazones
        actualizarEstadoLogin();
        pintarLista();
        map.closePopup(); 

    } else {
        if (modalLogin) modalLogin.hide();

        const modalError = new bootstrap.Modal(document.getElementById('modalError'));
        modalError.show();
        
        document.getElementById('input-pass').value = '';
    }
});

actualizarEstadoLogin(); 
cargarDatos();