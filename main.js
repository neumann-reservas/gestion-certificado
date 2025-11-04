const SCRIPT_URL = 'https://script.google.com/macros/s/AKfycbx29UMbtBQ3KIkyzJczniRUSnJWwdDvV2p1v82Ff7dbNjS10tzIwm0oMDZwNSb-sWkL/exec';
let table;
let chartMarcasInstance;
let chartEstadosInstance;

$(document).ready(function() {
    cargarDatos();

    // --- NUEVO: Event Listener para actualizar el título del modal en vivo ---
    // Se activa cada vez que el valor del <select> con id 'modalEstado' cambia.
    $('#modalEstado').on('change', function() {
        const nuevoEstadoTexto = $(this).find('option:selected').text(); // Obtiene el texto visible (ej: "Terminado")
        const nuevoEstadoValor = $(this).val(); // Obtiene el valor interno (ej: "Terminado")
        let claseEstado = 'bg-status-proceso'; // Clase por defecto

        if (nuevoEstadoValor === 'Terminado') {
            claseEstado = 'bg-status-terminado';
        } else if (nuevoEstadoValor === 'Observaciones') {
            claseEstado = 'bg-status-observaciones';
        }
        
        // Busca el badge en el título y actualiza su texto y sus clases de color.
        $('#modalStatusBadge')
            .text(nuevoEstadoTexto)
            .removeClass('bg-status-proceso bg-status-terminado bg-status-observaciones')
            .addClass(claseEstado);
    });
});

function generarReportesYGraficos(data) {
    const reportes = {
        total: data.length, enProceso: 0, terminado: 0, observaciones: 0,
        cambridge: 0, blackwell: 0, madisonOK: 0
    };

    data.forEach(registro => {
        const estado = registro.Estado || 'En Proceso';
        if (estado === 'Terminado' || estado === 'Cerrado - Ganado') {
            reportes.terminado++;
        } else if (estado === 'Observaciones' || estado === 'Cerrado - Perdido') {
            reportes.observaciones++;
        } else {
            reportes.enProceso++;
        }

        const marca = registro.Marca;
        if (marca === 'Cambridge') reportes.cambridge++;
        else if (marca === 'Blackwell') reportes.blackwell++;
        else if (marca === 'MadisonOK') reportes.madisonOK++;
    });

    $('#reporteTotal').text(reportes.total);
    $('#reporteEnProceso').text(reportes.enProceso);
    $('#reporteTerminado').text(reportes.terminado);
    $('#reporteObservaciones').text(reportes.observaciones);

    const ctxEstados = document.getElementById('chartPorEstado').getContext('2d');
    if (chartEstadosInstance) chartEstadosInstance.destroy();
    chartEstadosInstance = new Chart(ctxEstados, {
        type: 'doughnut',
        data: {
            labels: ['En Proceso', 'Terminado', 'Observaciones'],
            datasets: [{
                data: [reportes.enProceso, reportes.terminado, reportes.observaciones],
                backgroundColor: ['#3b82f6', '#10b981', '#f59e0b'],
                borderColor: '#ffffff',
                borderWidth: 4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { position: 'bottom', labels: { usePointStyle: true, boxWidth: 8, padding: 20 } } },
            cutout: '60%'
        }
    });

    const ctxMarcas = document.getElementById('chartPorMarca').getContext('2d');
    if (chartMarcasInstance) chartMarcasInstance.destroy();
    chartMarcasInstance = new Chart(ctxMarcas, {
        type: 'bar',
        data: {
            labels: ['Cambridge', 'Blackwell', 'MadisonOK'],
            datasets: [{
                label: 'Nº de Registros',
                data: [reportes.cambridge, reportes.blackwell, reportes.madisonOK],
                backgroundColor: ['#60a5fa', '#9ca3af', '#5eead4'],
                borderRadius: 4
            }]
        },
        options: {
            indexAxis: 'y',
            responsive: true,
            maintainAspectRatio: false,
            plugins: { legend: { display: false } },
            scales: {
                x: { grid: { drawOnChartArea: false } },
                y: { grid: { display: false } }
            }
        }
    });
}

function cargarDatos() {
    $('#loadingOverlay').removeClass('d-none');
    fetch(`${SCRIPT_URL}?action=list`)
        .then(res => res.json()).then(res => {
            if (res.success) {
                if (table) table.destroy();

                const processedData = res.data.map(item => {
                    let estadoSimplificado = 'En Proceso';
                    if (item.Estado === 'Terminado' || item.Estado === 'Cerrado - Ganado') estadoSimplificado = 'Terminado';
                    else if (item.Estado === 'Observaciones' || item.Estado === 'Cerrado - Perdido') estadoSimplificado = 'Observaciones';
                    item.EstadoSimplificado = estadoSimplificado;
                    return item;
                });

                table = $('#registrosTable').DataTable({
                    data: processedData,
                    responsive: true,
                    columns: [
                        { data: 'ID' },
                        {
                            data: 'Marca',
                            render: function(data) {
                                if (!data) return '';
                                let brandClass = '';
                                if (data.toLowerCase() === 'cambridge') brandClass = 'bg-cambridge';
                                else if (data.toLowerCase() === 'blackwell') brandClass = 'bg-blackwell';
                                else if (data.toLowerCase() === 'madisonok') brandClass = 'bg-madisonok';
                                return `<span class="badge ${brandClass}">${data}</span>`;
                            }
                        },
                        { data: 'Nombres' }, { data: 'Apellidos' },
                        {
                            data: 'EstadoSimplificado',
                            render: function(data) {
                                let statusClass = 'bg-status-proceso'; // Default
                                if (data === 'Terminado') statusClass = 'bg-status-terminado';
                                if (data === 'Observaciones') statusClass = 'bg-status-observaciones';
                                return `<span class="badge ${statusClass}">${data}</span>`;
                            }
                        },
                        { data: 'FechaPago', defaultContent: '-' },
                        { data: 'Monto', defaultContent: '-' },
                        { data: null, render: (data, type, row) => `<button class="btn btn-sm btn-primary" onclick='abrirModalEdicion("${row.ID}")'>Gestionar</button>` }
                    ],
                    order: [[0, 'desc']],
                    language: { url: 'https://cdn.datatables.net/plug-ins/1.13.7/i18n/es-ES.json' }
                });

                generarReportesYGraficos(res.data);

            } else { Swal.fire('Error', res.message, 'error'); }
        }).catch(err => Swal.fire('Error', `Error al cargar datos: ${err.message}`, 'error')).finally(() => $('#loadingOverlay').addClass('d-none'));
}

function abrirModalEdicion(id) {
    const originalData = table.rows((idx, data, node) => data.ID === id).data()[0];
    if (!originalData) return;

    const rowData = { ...originalData };

    // --- CAMBIO: Lógica para el título dinámico ---
    let estadoVisible = 'En Proceso';
    let claseEstado = 'bg-status-proceso';
    if (rowData.Estado === 'Terminado' || rowData.Estado === 'Cerrado - Ganado') {
        estadoVisible = 'Terminado';
        claseEstado = 'bg-status-terminado';
    } else if (rowData.Estado === 'Observaciones' || rowData.Estado === 'Cerrado - Perdido') {
        estadoVisible = 'Con Observaciones';
        claseEstado = 'bg-status-observaciones';
    }
    $('#modalTitle').html(`Registro: ${id} <span class="badge ${claseEstado} ms-2" id="modalStatusBadge">${estadoVisible}</span>`);
    
    $('#editId').val(id);
    $('#modalId').val(rowData.ID);
    $('#modalTimestamp').val(rowData.Timestamp || '');
    $('#modalMarca').val(rowData.Marca || '');
    $('#modalNombres').val(rowData.Nombres || '');
    $('#modalApellidos').val(rowData.Apellidos || '');
    $('#modalCorreo').val(rowData.Correo || '');
    $('#modalTelefono').val(rowData.Telefono || '');
    $('#modalPais').val(rowData.Pais || '');
    $('#modalCodigoMatricula').val(rowData.CodigoMatricula || '');
    $('#modalComentarios').val(rowData.Comentarios || '');
    $('#modalUrlArchivo').val(rowData.UrlArchivo || '');
    if (rowData.UrlArchivo) { $('#modalUrlArchivoLink').attr('href', rowData.UrlArchivo).removeClass('d-none'); } else { $('#modalUrlArchivoLink').addClass('d-none'); }

    const estadoActual = rowData.Estado; 
    if (estadoActual === 'Terminado' || estadoActual === 'Cerrado - Ganado') {
        $('#modalEstado').val('Terminado');
    } else if (estadoActual === 'Observaciones' || estadoActual === 'Cerrado - Perdido') {
        $('#modalEstado').val('Observaciones');
    } else {
        $('#modalEstado').val('En Proceso');
    }

    $('#modalFechaVerificacion').val(rowData.FechaVerificacion || '');
    $('#modalMonto').val(rowData.Monto || '');
    $('#modalMoneda').val(rowData.Moneda || 'USD');
    $('#modalFechaPago').val(rowData.FechaPago || '');
    $('#modalCodigoPago').val(rowData.CodigoPago || '');
    $('#modalUrlAdjuntoPago').val(rowData.UrlAdjuntoPago || '');
    $('#modalAdjuntoPagoFile').val('');
    if (rowData.UrlAdjuntoPago) { $('#modalUrlAdjuntoPagoLink').attr('href', rowData.UrlAdjuntoPago).removeClass('d-none'); } else { $('#modalUrlAdjuntoPagoLink').addClass('d-none'); }
    new bootstrap.Modal('#editModal').show();
}

function guardarEdicion() {
    $('#loadingOverlay').removeClass('d-none');
    const fileInput = document.getElementById('modalAdjuntoPagoFile');
    const file = fileInput.files[0];
    const datos = {
        action: 'edit', id: $('#editId').val(),
        estado: $('#modalEstado').val(),
        fechaverificacion: $('#modalFechaVerificacion').val(),
        monto: $('#modalMonto').val(),
        moneda: $('#modalMoneda').val(),
        fechapago: $('#modalFechaPago').val(),
        codigopago: $('#modalCodigoPago').val(),
        urladjuntopago: $('#modalUrlAdjuntoPago').val()
    };
    
    const handleResponse = (res) => {
        $('#loadingOverlay').addClass('d-none');
        if (res.success) {
            bootstrap.Modal.getInstance($('#editModal')).hide();
            Swal.fire({ icon: 'success', title: '¡Éxito!', text: res.message });
            cargarDatos();
        } else { 
            Swal.fire({ icon: 'error', title: 'Error', text: `Ocurrió un error en el servidor: ${res.message}` }); 
        }
    };

    const handleError = (err) => {
        $('#loadingOverlay').addClass('d-none');
        Swal.fire({ icon: 'error', title: 'Error de Conexión', text: `No se pudo guardar el registro. Error: ${err.message}` });
    };
    
    const sendFinalData = (dataToSend) => {
        const usePost = !!dataToSend.adjuntopago_base64;
        if (usePost) {
            fetch(SCRIPT_URL, { method: 'POST', body: new URLSearchParams(dataToSend) })
                .then(res => res.json()).then(handleResponse).catch(handleError);
        } else {
            fetch(`${SCRIPT_URL}?${new URLSearchParams(dataToSend)}`)
                .then(res => res.json()).then(handleResponse).catch(handleError);
        }
    };
    
    if (file) {
        const reader = new FileReader();
        reader.onload = function(e) {
            datos.adjuntopago_base64 = e.target.result.split(',')[1];
            datos.adjuntopago_filename = file.name;
            datos.adjuntopago_mimetype = file.type;
            sendFinalData(datos);
        };
        reader.readAsDataURL(file);
    } else {
        sendFinalData(datos);
    }
}