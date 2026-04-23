import { TestBed } from '@angular/core/testing';

import { WochenTracker } from './wochen-tracker';

describe('WochenTracker', () => {
  let service: WochenTracker;

  beforeEach(() => {
    TestBed.configureTestingModule({});
    service = TestBed.inject(WochenTracker);
  });

  it('should be created', () => {
    expect(service).toBeTruthy();
  });
});
