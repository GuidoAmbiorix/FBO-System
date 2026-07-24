-- Seed test data for FBO-System
-- Run: sqlite3 <path-to-queren.db> < tools/seed.sql

-- CONFIG
INSERT OR REPLACE INTO config (clave, valor) VALUES ('tasa_usd_dop', '58.50');
INSERT OR REPLACE INTO config (clave, valor) VALUES ('nombre_negocio', 'Queren FBA Store');
INSERT OR REPLACE INTO config (clave, valor) VALUES ('reparto_retiro', '40');
INSERT OR REPLACE INTO config (clave, valor) VALUES ('reparto_reinv', '40');
INSERT OR REPLACE INTO config (clave, valor) VALUES ('reparto_reserva', '20');
INSERT OR REPLACE INTO config (clave, valor) VALUES ('pais', 'US');

-- PRODUCTOS (8 products: 7 abiertos + 1 cerrado)
INSERT OR REPLACE INTO productos (id, nombre, alias, codigos, unidades, costo_dop, peso_kg, region, etiqueta_usd, envio_manual_dop, precio_venta_usd, desc_amazon_usd, estado, fecha_cierre, lote_desde_fecha, stock_alerta, notas, creado_en)
VALUES
('prod_lactoval','Lactoval Feminine Wash','Lactoval Jabon intimo,Lactoval Jabon','B09LCTV001',30,18000,8.5,'america',15.00,0,33.93,11.40,'abierto','','2026-06-01',5,'Best seller - lote junio 2026','2026-06-01'),
('prod_iberdo','Iberdo Crema Intima','Iberdo Crema','B09IBRD002',20,14000,4.2,'america',10.00,0,28.50,9.85,'abierto','','2026-06-01',5,'','2026-06-01'),
('prod_procicar','Procicar Gel Cicatrizante','Procicar Gel','B09PRCC003',15,12000,3.0,'america',8.00,0,42.00,14.10,'abierto','','2026-06-15',3,'Margen alto','2026-06-01'),
('prod_thrombocid','Thrombocid Forte Gel','Thrombocid Forte,Thrombocid','B09THRB004',18,16200,5.5,'europa',12.00,0,38.75,13.20,'abierto','','2026-06-01',4,'Importado de Espana','2026-06-01'),
('prod_betapirox','Betapirox Shampoo Anticaspa','Betapirox Shampoo','B09BTPX005',25,10000,7.0,'america',12.50,0,25.99,8.95,'abierto','','2026-06-01',5,'','2026-06-01'),
('prod_infaderm','Infaderm Crema Bebe','Infaderm Crema','B09INFD006',12,7200,2.8,'america',6.00,0,19.99,7.20,'abierto','','2026-06-01',3,'Producto sensible - revisar expiracion','2026-06-01'),
('prod_medihealth','Medihealth Shampoo Ketoconazol','Medihealth Shampoo','B09MDHL007',20,11000,5.8,'america',11.00,0,31.50,10.80,'abierto','','2026-06-01',4,'','2026-06-01'),
('prod_oldlactoval','Lactoval Feminine Wash (Lote May)','Lactoval','B09LCTV001',20,12000,6.0,'america',10.00,4500,33.93,11.40,'cerrado','2026-05-30','2026-04-01',5,'Lote anterior - cerrado','2026-04-01');

-- VENTAS (18 records)
INSERT OR IGNORE INTO ventas (id, producto_id, producto_nombre, order_id, unidades, fecha, origen, archivo, importacion_id, creado_en) VALUES
('v001','prod_lactoval','Lactoval Feminine Wash','112-0241169-5289053',1,'2026-07-07','manual','','','2026-07-23'),
('v002','prod_lactoval','Lactoval Feminine Wash','112-7734521-8823456',1,'2026-07-07','manual','','','2026-07-23'),
('v003','prod_iberdo','Iberdo Crema Intima','112-9928374-1123789',1,'2026-07-07','manual','','','2026-07-23'),
('v004','prod_procicar','Procicar Gel Cicatrizante','112-5567823-4490122',1,'2026-07-08','manual','','','2026-07-23'),
('v005','prod_thrombocid','Thrombocid Forte Gel','112-3341256-7781234',1,'2026-07-08','manual','','','2026-07-23'),
('v006','prod_betapirox','Betapirox Shampoo Anticaspa','112-6654321-9987654',1,'2026-07-08','manual','','','2026-07-23'),
('v007','prod_infaderm','Infaderm Crema Bebe','112-1122334-5566778',1,'2026-07-09','manual','','','2026-07-23'),
('v008','prod_medihealth','Medihealth Shampoo Ketoconazol','112-3344556-7788990',1,'2026-07-09','manual','','','2026-07-23'),
('v009','prod_lactoval','Lactoval Feminine Wash','112-2233445-6677889',1,'2026-07-09','manual','','','2026-07-23'),
('v010','prod_procicar','Procicar Gel Cicatrizante','112-5566778-9900112',1,'2026-07-09','manual','','','2026-07-23'),
('v011','prod_lactoval','Lactoval Feminine Wash','112-7788990-1122334',1,'2026-07-10','csv','','','2026-07-23'),
('v012','prod_thrombocid','Thrombocid Forte Gel','112-6677889-0011223',1,'2026-07-10','csv','','','2026-07-23'),
('v013','prod_betapirox','Betapirox Shampoo Anticaspa','112-8899001-2233445',1,'2026-07-10','csv','','','2026-07-23'),
('v014','prod_iberdo','Iberdo Crema Intima','112-4455667-8899001',1,'2026-07-09','csv','','','2026-07-23'),
('v015','prod_lactoval','Lactoval Feminine Wash','112-1234567-8901234',1,'2026-07-11','csv','','','2026-07-23'),
('v016','prod_medihealth','Medihealth Shampoo Ketoconazol','112-5678901-2345678',1,'2026-07-11','csv','','','2026-07-23'),
('v017','prod_lactoval','Lactoval Feminine Wash','112-9001122-3344556',1,'2026-06-23','csv','','','2026-07-23'),
('v018','prod_procicar','Procicar Gel Cicatrizante','112-9223344-5566778',1,'2026-06-24','csv','','','2026-07-23');

-- DEVOLUCIONES (6 records)
INSERT OR IGNORE INTO devoluciones (id, producto_id, monto_usd, fecha, nota) VALUES
('d001','prod_lactoval',33.93,'2026-07-05','Cliente dice que no era lo esperado'),
('d002','prod_thrombocid',38.75,'2026-07-10','Producto llego danado'),
('d003','prod_betapirox',25.99,'2026-06-28','Devolucion automatica Amazon'),
('d004','prod_iberdo',28.50,'2026-07-12','Producto equivocado enviado'),
('d005','prod_procicar',42.00,'2026-07-01',''),
('d006','prod_infaderm',19.99,'2026-07-15','Cliente cambio de opinion');

-- GASTOS (12 records across all categories)
INSERT OR IGNORE INTO gastos (id, categoria, descripcion, monto, moneda, envio_dop, etiqueta_usd, fecha) VALUES
('g001','envio-fba','Envio lote Lactoval junio',0,'USD',4200,15.00,'2026-06-05'),
('g002','envio-fba','Envio lote Iberdo + Procicar',0,'USD',3800,18.00,'2026-06-10'),
('g003','envio-fba','Envio Thrombocid desde Espana',0,'USD',6500,12.00,'2026-06-12'),
('g004','etiquetas','Rollo etiquetas FNSKU x500',12.50,'USD',0,0,'2026-06-03'),
('g005','etiquetas','Etiquetas de caja FBA',8.00,'USD',0,0,'2026-06-15'),
('g006','publicidad','Sponsored Products - Lactoval',85.00,'USD',0,0,'2026-07-01'),
('g007','publicidad','Sponsored Brands - General',45.00,'USD',0,0,'2026-07-10'),
('g008','herramientas','Helium10 suscripcion mensual',79.00,'USD',0,0,'2026-07-01'),
('g009','herramientas','Keepa API tokens',19.00,'USD',0,0,'2026-07-01'),
('g010','empaque','Cajas de carton x50',1500,'DOP',0,0,'2026-06-08'),
('g011','legal','Registro marca IMPI',350.00,'USD',0,0,'2026-05-15'),
('g012','otro','Muestras de producto nuevas',2800,'DOP',0,0,'2026-07-05');

-- RETIROS (5 records)
INSERT OR IGNORE INTO retiros (id, monto_usd, fecha, nota, producto_id) VALUES
('r001',150.00,'2026-06-30','Retiro quincenal junio',''),
('r002',200.00,'2026-07-15','Retiro quincenal julio',''),
('r003',75.00,'2026-07-08','Retiro parcial Lactoval','prod_lactoval'),
('r004',50.00,'2026-07-12','Retiro emergencia',''),
('r005',120.00,'2026-05-31','Corte de lote - Lactoval Feminine Wash (Lote May)','prod_oldlactoval');

-- REEMBOLSOS (8 records: all types and states, most with money recovered)
INSERT OR IGNORE INTO reembolsos (id, producto_id, producto_nombre, tipo, unidades, monto_estimado_usd, monto_recibido_usd, fecha_incidente, fecha_limite, estado, notas, creado_en) VALUES
('rb001','prod_lactoval','Lactoval Feminine Wash','devolucion_no_reembolsada',1,33.93,33.93,'2026-06-01','2026-07-31','recibido','Dinero recuperado completo tras reclamo','2026-07-23'),
('rb002','prod_betapirox','Betapirox Shampoo Anticaspa','cobro_incorrecto',2,18.50,18.50,'2026-05-15','2026-08-13','recibido','Reembolso total recibido - peso corregido','2026-07-23'),
('rb003','prod_thrombocid','Thrombocid Forte Gel','devolucion_no_reembolsada',1,38.75,38.75,'2026-04-10','2026-06-09','recibido','Recuperado antes de vencimiento','2026-07-23'),
('rb004','prod_procicar','Procicar Gel Cicatrizante','perdida_almacen',3,126.00,110.00,'2026-07-01','2027-12-28','recibido','Reembolso parcial - Amazon pago 110 de 126','2026-07-23'),
('rb005','prod_infaderm','Infaderm Crema Bebe','dano_almacen',2,39.98,39.98,'2026-06-20','2027-12-17','recibido','Reembolso completo por dano en almacen','2026-07-23'),
('rb006','prod_iberdo','Iberdo Crema Intima','perdida_almacen',1,28.50,28.50,'2026-05-20','2027-11-16','recibido','Caso #12345 resuelto - dinero recuperado','2026-07-23'),
('rb007','prod_medihealth','Medihealth Shampoo Ketoconazol','cobro_incorrecto',1,15.00,12.80,'2026-04-01','2026-06-30','recibido','Reembolso parcial recibido','2026-07-23'),
('rb008','prod_lactoval','Lactoval Feminine Wash','otro',1,33.93,0,'2026-03-15','2026-09-11','rechazado','Amazon rechazo el reclamo - fuera de politica','2026-07-23');

-- CORTES (1 historical record for closed lot)
INSERT OR IGNORE INTO cortes (id, producto_id, producto_nombre, fecha, unidades, vendidas, ingresos_usd, inversion_usd, ganancia_usd, monto_retiro_usd, monto_reinv_usd, monto_reserva_usd, notas, creado_en)
VALUES ('c001','prod_oldlactoval','Lactoval Feminine Wash (Lote May)','2026-05-30',20,20,420.00,300.00,120.00,48.00,48.00,24.00,'Primer lote cerrado exitosamente','2026-05-30');
