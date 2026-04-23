import {
  Component,
  DestroyRef,
  effect,
  inject,
  OnInit,
  signal,
} from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { FormInterface } from '@shared/interfaces/Form.interface';
import { WochenTrackerStore } from '../store/wochen-tracker.store';

@Component({
  selector: 'app-form',
  standalone: true,
  imports: [ReactiveFormsModule],
  templateUrl: './form.html',
  styleUrl: './form.css',
})
export class Form implements OnInit {
  private fb = inject(FormBuilder);
  protected store = inject(WochenTrackerStore);
  private destroyRef = inject(DestroyRef);

  isEditMode = signal(false);

  trackerForm = this.fb.nonNullable.group({
    // ... (Deine Controls bleiben unverändert)
    stimmung: [7, [Validators.required]],
    koerperlich: [6, [Validators.required]],
    gut: [''],
    nichtGut: [''],
    tabletten: this.fb.nonNullable.group({
      mo: [true],
      di: [true],
      mi: [false],
      do: [true],
      fr: [true],
      sa: [false],
      so: [true],
    }),
    essenTrinken: [8, [Validators.required]],
    hygiene: [9, [Validators.required]],
    symptome: this.fb.nonNullable.group({
      unruhe: [false],
      schlaf: [false],
      appetit: [false],
      konzentration: [false],
      magen: [false],
      gereizt: [false],
      kopfschmerz: [false],
      zittern: [false],
      anspannung: [false],
    }),
    kalenderWoche: ['', Validators.required],
  });

  constructor() {
    // Effect reagiert automatisch und synchron auf Änderungen im Store-Signal
    effect(() => {
      const data = this.store.historyForWeek();

      if (data) {
        // Daten vorhanden: Formular befüllen und sperren
        this.trackerForm.patchValue(data, { emitEvent: false });
        this.isEditMode.set(false);
        this.lockForm();
      } else {
        // Keine Daten: Formular leeren (damit alte Werte verschwinden) und entsperren
        const currentWeek = this.trackerForm.controls.kalenderWoche.value;
        this.trackerForm.reset(undefined, { emitEvent: false });
        // Kalenderwoche wieder setzen, da reset() sie gelöscht hat
        this.trackerForm.controls.kalenderWoche.setValue(currentWeek, {
          emitEvent: false,
        });
        this.isEditMode.set(false);
        this.unlockForm();
      }
    });
  }

  ngOnInit() {
    const currentWeek = this.getISOWeek(new Date());
    this.trackerForm.controls.kalenderWoche.setValue(currentWeek, {
      emitEvent: false,
    });

    this.loadWeek(currentWeek);

    this.trackerForm.controls.kalenderWoche.valueChanges
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe((week) => {
        if (week) this.loadWeek(week);
      });
  }

  private loadWeek(week: string) {
    // Nur noch den Store anstoßen. Die Logik passiert reaktiv im effect().
    this.store.getWeek({ weekSelector: week });
  }

  private lockForm() {
    Object.keys(this.trackerForm.controls).forEach((key) => {
      if (key !== 'kalenderWoche') {
        this.trackerForm.get(key)?.disable({ emitEvent: false });
      }
    });
  }

  private unlockForm() {
    Object.keys(this.trackerForm.controls).forEach((key) => {
      this.trackerForm.get(key)?.enable({ emitEvent: false });
    });
  }

  toggleEdit() {
    this.isEditMode.set(true);
    this.unlockForm();
  }

  onSave() {
    if (this.trackerForm.valid) {
      const formdata: FormInterface = this.trackerForm.getRawValue();
      this.store.saveForm(formdata);
      this.isEditMode.set(false);
      this.lockForm();
    }
  }

  private getISOWeek(date: Date): string {
    // ... (Dein ISO-Code bleibt unverändert)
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
}
