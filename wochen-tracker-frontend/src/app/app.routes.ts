import { Routes } from '@angular/router';
import { Analysis } from './analysis/analysis';
import { Form } from './form/form';

export const routes: Routes = [
  { path: '', redirectTo: 'formular', pathMatch: 'full' }, // Optional: Default Route
  { path: 'formular', component: Form },
  { path: 'auswertung', component: Analysis },
];
