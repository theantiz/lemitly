DO
$$
BEGIN
   IF NOT EXISTS (SELECT FROM pg_roles WHERE rolname = 'lemitly') THEN
      CREATE ROLE lemitly LOGIN PASSWORD 'lemitly';
   END IF;
END
$$;

SELECT 'CREATE DATABASE lemitly OWNER lemitly'
WHERE NOT EXISTS (SELECT FROM pg_database WHERE datname = 'lemitly')\gexec
