interface Publisher {
  publish(topic: string, data: string | ArrayBuffer | Uint8Array, compress?: boolean): number
}

let _pub: Publisher | null = null

export function setWsServer(server: Publisher) {
  _pub = server
}

export function wsPublish(topic: string, data: unknown) {
  _pub?.publish(topic, JSON.stringify(data))
}
