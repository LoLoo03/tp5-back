# Usamos una imagen oficial de Node.js como base.
# La versión 18-alpine es ligera y recomendada para producción.
FROM node:18-alpine

# Establecemos el directorio de trabajo dentro del contenedor.
WORKDIR /usr/src/app

# Copiamos los archivos de definición de dependencias.
# Usamos 'COPY' en lugar de 'ADD' ya que es más explícito y seguro.
COPY package*.json ./

# Instalamos las dependencias del proyecto.
# 'npm ci' es más rápido y seguro para entornos de producción que 'npm install'.
RUN npm install --only=production

# Copiamos el resto de los archivos de la aplicación.
COPY . .

# Exponemos el puerto en el que se ejecutará la aplicación.
EXPOSE 3000

# Definimos el comando para iniciar la aplicación cuando se lance el contenedor.
CMD [ "node", "index.js" ]

