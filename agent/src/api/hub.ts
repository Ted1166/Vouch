import type { Response } from "express";

export class EventHub {
    private readonly clients = new Set<Response>();
    private beat: NodeJS.Timeout | undefined;

    add(response: Response): void {
        this.clients.add(response);
        response.on("close", () => this.clients.delete(response));
        if (!this.beat) {
            this.beat = setInterval(() => this.ping(), 15_000);
            this.beat.unref();
        }
    }

    publish(event: string, data: unknown): void {
        const payload = `event: ${event}\ndata: ${JSON.stringify(data)}\n\n`;
        for (const client of this.clients) client.write(payload);
    }

    private ping(): void {
        for (const client of this.clients) client.write(": ping\n\n");
    }

    close(): void {
        if (this.beat) clearInterval(this.beat);
        this.beat = undefined;
        for (const client of this.clients) client.end();
        this.clients.clear();
    }

    get size(): number {
        return this.clients.size;
    }
}
