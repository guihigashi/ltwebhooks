import { SQL } from "bun"

async function pathOrHostname(): Promise<Pick<SQL.PostgresOrMySQLOptions, "path" | "hostname"> | undefined> {
  const pgHost = process.env.PGHOST

  if (pgHost) {
    try {
      const stats = await Bun.file(pgHost).stat()
      if (stats.isDirectory()) {
        return {
          path: pgHost,
        }
      }
    } catch (e) {
      console.error(e)
    }

    return {
      hostname: pgHost,
    }
  }
}

const connectTo = await pathOrHostname()

const pool = new SQL({
  adapter: "postgres",
  username: process.env.PGUSERNAME,
  password: process.env.PGPASSWORD,
  database: process.env.PGDATABASE,
  ...connectTo,
  max: 2,
  idleTimeout: 30,
  connection: {
    application_name: "webhooks",
  },
  onconnect: () => {
    console.log("connected to database")
  },
  onclose: () => {
    console.log("connection closed")
  },
})

const server = Bun.serve({
  port: 8000,
  routes: {
    "/resend": {
      POST: async (req) => {
        const payload = await req.json()

        await pool`insert into resend_email(payload)
                                values (${payload}::jsonb)`

        return new Response(null, { status: 200 })
      },
    },
  },
})

console.log(`server is listening on ${server.url}`)
