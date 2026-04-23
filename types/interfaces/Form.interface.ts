export interface FormInterface {
  stimmung: number;
  koerperlich: number;
  gut: string;
  nichtGut: string;
  tabletten: {
    mo: boolean;
    di: boolean;
    mi: boolean;
    do: boolean;
    fr: boolean;
    sa: boolean;
    so: boolean;
  };
  essenTrinken: number;
  hygiene: number;
  symptome: {
    unruhe: boolean;
    appetit: boolean;
    magen: boolean;
    schlaf: boolean;
    gereizt: boolean;
    kopfschmerz: boolean;
    zittern: boolean;
    anspannung: boolean;
  };
  kalenderWoche: string;
}

export interface Historyinterface {
  ID: string;
  createdAt: Date;
  updatedAt: Date;
  stimmung: number;
  koerperlich: number;
  gut: string;
  nichtGut: string;
  mo: boolean;
  di: boolean;
  mi: boolean;
  do: boolean;
  fr: boolean;
  sa: boolean;
  so: boolean;
  essenTrinken: number;
  hygiene: number;
  unruhe: boolean;
  appetit: boolean;
  magen: boolean;
  schlaf: boolean;
  gereizt: boolean;
  kopfschmerz: boolean;
  zittern: boolean;
  anspannung: boolean;
  kalenderWoche: string;
}
