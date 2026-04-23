import { Injectable } from '@nestjs/common';
import { FormInterface } from '@shared/interfaces/Form.interface';
import { PrismaService } from 'src/prisma/prisma.service';

@Injectable()
export class WochenTrackerService {
  constructor(private prisma: PrismaService) {}

  async create(createWochenTrackerDto: FormInterface) {
    const { tabletten, symptome, ...rest } = createWochenTrackerDto;

    return await this.prisma.history.create({
      data: {
        ...rest,
        ...tabletten,
        ...symptome,
      },
    });
  }
  async update(dto: FormInterface, id: string) {
    return await this.prisma.history.update({
      where: { ID: id },
      data: { ...dto, ...dto.tabletten, ...dto.symptome },
    });
  }

  getIsoWeekString(date: Date): string {
    const d = new Date(
      Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()),
    );
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    const weekNo = Math.ceil(
      ((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7,
    );
    return `${d.getUTCFullYear()}-W${weekNo.toString().padStart(2, '0')}`;
  }

  // wochen-tracker.service.ts

  async getWeek(weekSelector: string) {
    // 1. findFirst statt findMany nutzen
    const entry = await this.prisma.history.findFirst({
      where: { kalenderWoche: weekSelector },
    });

    // 2. Wenn nichts gefunden wurde, explizit null zurückgeben
    if (!entry) {
      return null;
    }

    // 3. Ein einzelnes Objekt zurückgeben (kein .map mehr nötig)
    return {
      ID: entry.ID,
      createdAt: entry.createdAt,
      stimmung: entry.stimmung,
      koerperlich: entry.koerperlich,
      gut: entry.gut,
      nichtGut: entry.nichtGut,
      essenTrinken: entry.essenTrinken,
      hygiene: entry.hygiene,
      kalenderWoche: entry.kalenderWoche,
      tabletten: {
        mo: entry.mo,
        di: entry.di,
        mi: entry.mi,
        do: entry.do,
        fr: entry.fr,
        sa: entry.sa,
        so: entry.so,
      },
      symptome: {
        unruhe: entry.unruhe,
        appetit: entry.appetit,
        magen: entry.magen,
        schlaf: entry.schlaf,
        gereizt: entry.gereizt,
        kopfschmerz: entry.kopfschmerz,
        zittern: entry.zittern,
        anspannung: entry.anspannung,
      },
    };
  }

  async find(since?: Date) {
    let whereClause = {};

    // 1. Datum in "YYYY-Www" umwandeln, falls übergeben
    if (since) {
      const d = new Date(
        Date.UTC(since.getFullYear(), since.getMonth(), since.getDate()),
      );
      const dayNum = d.getUTCDay() || 7;
      d.setUTCDate(d.getUTCDate() + 4 - dayNum);
      const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
      const weekNo = Math.ceil(
        ((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7,
      );
      const weekString = `${d.getUTCFullYear()}-W${weekNo.toString().padStart(2, '0')}`;

      whereClause = { kalenderWoche: { gte: weekString } };
    }

    // 2. Daten aus der DB holen und direkt chronologisch sortieren
    const rawData = await this.prisma.history.findMany({
      where: whereClause,
      orderBy: {
        kalenderWoche: 'asc', // Wichtig für das Diagramm im Frontend!
      },
    });

    // 3. Flache DB-Struktur in verschachteltes Frontend-Interface mappen
    return rawData.map((entry) => ({
      ID: entry.ID,
      createdAt: entry.createdAt,
      stimmung: entry.stimmung,
      koerperlich: entry.koerperlich,
      gut: entry.gut,
      nichtGut: entry.nichtGut,
      essenTrinken: entry.essenTrinken,
      hygiene: entry.hygiene,
      kalenderWoche: entry.kalenderWoche,
      tabletten: {
        mo: entry.mo,
        di: entry.di,
        mi: entry.mi,
        do: entry.do,
        fr: entry.fr,
        sa: entry.sa,
        so: entry.so,
      },
      symptome: {
        unruhe: entry.unruhe,
        appetit: entry.appetit,
        magen: entry.magen,
        schlaf: entry.schlaf,
        gereizt: entry.gereizt,
        kopfschmerz: entry.kopfschmerz,
        zittern: entry.zittern,
        anspannung: entry.anspannung,
      },
    }));
  }
}
