import React from 'react';

interface DatosAccesoProps {
  userName: string;
  celular: string;
}

const DatosAcceso: React.FC<DatosAccesoProps> = ({
  userName,
  celular,
}) => {
  return (
    <div className="flex-1 h-72 p-4 rounded-lg border-2 border-gray-300 flex flex-col justify-start items-start gap-4 font-poppins">
      <div className="w-full text-[#111111] text-lg font-semibold leading-7">Datos de acceso</div>
      <div className="w-full flex flex-col justify-start items-start gap-2">
        <div className="w-full flex justify-start items-center">
          <div className="text-[#111111] text-base font-semibold leading-6">Nombre de usuario</div>
        </div>
        <div className="w-full text-[#111111] text-base font-normal leading-6">{userName}</div>
      </div>
      <div className="w-full flex flex-col justify-start items-start gap-2">
        <div className="w-full flex justify-start items-center">
          <div className="text-[#111111] text-base font-semibold leading-6">Contraseña</div>
        </div>
        <div className="w-full flex items-center relative">
          <span className="text-[#111111] text-base font-normal leading-6">********</span>
        </div>
        <span className="text-[#5E5D5D] text-sm font-poppins font-normal leading-[19.6px]">
          La contraseña no se puede consultar. Usa el flujo autenticado de cambio de contraseña.
        </span>
      </div>
      <div className="w-full flex flex-col justify-start items-start gap-2">
        <div className="w-full flex justify-start items-center">
          <div className="text-[#111111] text-base font-semibold leading-6">Celular</div>
        </div>
        <div className="w-full text-[#111111] text-base font-normal leading-6">{celular}</div>
      </div>
    </div>
  );
};

export default DatosAcceso;
