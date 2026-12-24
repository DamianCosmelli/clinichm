import React, { useEffect, useState } from 'react';
import { Bar, Pie } from 'react-chartjs-2';
import { Chart, CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend } from 'chart.js';
import { obtenerEstadisticasPacientes, PacienteEstadisticas } from '../../../services/pacientesService';
import Loading from '../../common/Loading';

Chart.register(CategoryScale, LinearScale, BarElement, ArcElement, Tooltip, Legend);

const COLORS = [
  '#8884d8', '#82ca9d', '#ffc658', '#ff8042', '#8dd1e1', '#d0ed57', '#a4de6c', '#d8854f'
];

const ESTADISTICAS_VACIAS: PacienteEstadisticas = {
  total: 0,
  porEdad: [],
  porMedioPublicidad: [],
};

const EstadisticaEtariaCaptacion: React.FC = () => {
  // Los totales llegan ya agrupados por el servidor: el reporte no descarga la tabla de
  // pacientes, que era lo que impedía paginar el listado.
  const [estadisticas, setEstadisticas] = useState<PacienteEstadisticas>(ESTADISTICAS_VACIAS);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    obtenerEstadisticasPacientes()
      .then(data => setEstadisticas(data))
      .catch(() => setEstadisticas(ESTADISTICAS_VACIAS))
      .finally(() => setLoading(false));
  }, []);

  const barData = {
    labels: estadisticas.porEdad.map(d => d.rango),
    datasets: [
      {
        label: 'Cantidad',
        data: estadisticas.porEdad.map(d => d.cantidad),
        backgroundColor: '#8884d8',
      },
    ],
  };

  const pieData = {
    labels: estadisticas.porMedioPublicidad.map(d => d.medio),
    datasets: [
      {
        data: estadisticas.porMedioPublicidad.map(d => d.cantidad),
        backgroundColor: COLORS,
      },
    ],
  };

  if (loading) {
    return <Loading />;
  }

  return (
    <div className="flex flex-col md:flex-row gap-8 w-full">
      {/* Título arriba de cada contenedor */}
      <div className="flex-1 flex flex-col">
        <h3 className="font-bold mb-2 w-full text-left">Distribución por edad</h3>
        <div className="bg-white rounded-lg shadow p-6 border border-gray-200 h-full flex-1 flex flex-col">
          <Bar
            data={barData}
            options={{
              responsive: true,
              plugins: {
                legend: { display: false },
                tooltip: { enabled: true },
              },
              scales: {
                x: {
                  title: {
                    display: true,
                    text: 'Edad',
                    font: { size: 16, weight: 'bold' },
                  },
                  grid: { display: false },
                },
                y: {
                  beginAtZero: true,
                  ticks: { stepSize: 1 },
                  grid: { display: false },
                },
              },
            }}
          />
        </div>
      </div>
      <div className="flex-1 flex flex-col">
        <h3 className="font-bold mb-2 w-full text-left">Método de captación</h3>
        <div className="bg-white rounded-lg shadow p-6 border border-gray-200 h-full flex-1 flex flex-col items-center justify-center">
          <div style={{ width: 220, height: 220 }}>
            <Pie
              data={pieData}
              options={{
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                  legend: { display: false },
                  tooltip: { enabled: true },
                },
              }}
            />
          </div>
          {/* Leyenda personalizada debajo, en una sola línea */}
          <div className="flex flex-wrap justify-center items-center gap-3 mt-2 w-full">
            {pieData.labels.map((label, idx) => (
              <div key={label} className="flex items-center gap-1">
                <span
                  className="inline-block rounded-full"
                  style={{
                    width: 12,
                    height: 12,
                    backgroundColor: COLORS[idx % COLORS.length],
                  }}
                />
                <span className="text-xs text-gray-700">{label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};

export default EstadisticaEtariaCaptacion;
