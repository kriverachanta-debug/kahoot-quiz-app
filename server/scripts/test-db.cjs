require('dotenv').config();
const { PrismaClient } = require('@prisma/client');
const p = new PrismaClient();
p.$connect()
  .then(() => {
    console.log('BD OK - Conectado a MariaDB');
    return p.$queryRawUnsafe('SELECT 1 as test');
  })
  .then((result) => {
    console.log('Consulta OK:', result);
    return p.$disconnect();
  })
  .catch((e) => {
    console.error('BD ERROR:', e.message);
    process.exit(1);
  });
