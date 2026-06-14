import { provideHttpClient } from '@angular/common/http';
import {
  HttpTestingController,
  provideHttpClientTesting
} from '@angular/common/http/testing';
import { TestBed, fakeAsync, tick } from '@angular/core/testing';
import { BehaviorSubject, of } from 'rxjs';
import { OpenapiImportModalComponent } from './openapi-import-modal.component';

// --- Module-level mocks: cut off deep transitive import chains ---

jest.mock('src/renderer/config', () => ({
  Config: {
    isWeb: false,
    maxLogsPerEnvironmentLimit: 1000,
    defaultMaxLogsPerEnvironment: 100,
    storageSaveDelay: 1000,
    defaultMainMenuSize: 100,
    defaultSecondaryMenuSize: 200,
    fileReWatchDelay: 3000,
    maxPromptLength: 500,
    appVersion: '0.0.0-test',
    websiteURL: 'https://mockoon.com/',
    apiURL: 'https://api.mockoon.com/',
    docs: {}
  }
}));

jest.mock('src/renderer/app/services/data.service', () => ({
  DataService: class {
    getNewEnvironmentPort = jest.fn().mockReturnValue(3001);
  }
}));

jest.mock('src/renderer/app/services/dialogs.service', () => ({
  DialogsService: class {
    showOpenDialog = jest.fn();
  }
}));

jest.mock('src/renderer/app/services/environments.service', () => ({
  EnvironmentsService: class {
    planOpenAPIReimport = jest.fn();
  }
}));

jest.mock('src/renderer/app/services/logger-service', () => ({
  LoggerService: class {
    logMessage = jest.fn();
  }
}));

jest.mock('src/renderer/app/services/main-api.service', () => ({
  MainApiService: class {
    invoke = jest.fn();
  }
}));

jest.mock('src/renderer/app/services/ui.service', () => ({
  UIService: class {
    getModalPayload$ = jest.fn();
    closeModal = jest.fn();
  }
}));

jest.mock('src/renderer/app/stores/store', () => ({
  Store: class {
    get = jest.fn().mockReturnValue({ reimportPlan: null });
    update = jest.fn();
    select = jest.fn();
  }
}));

jest.mock('src/renderer/app/stores/actions', () => ({
  updateOpenApiImportAction: jest.fn((payload) => payload)
}));

jest.mock('src/renderer/app/constants/editor.constants', () => ({
  defaultEditorOptions: { mode: 'json', options: {} }
}));

// --- Imports after mocks ---

import { DialogsService } from 'src/renderer/app/services/dialogs.service';
import { LoggerService } from 'src/renderer/app/services/logger-service';
import { MainApiService } from 'src/renderer/app/services/main-api.service';
import { UIService } from 'src/renderer/app/services/ui.service';
import { DataService } from 'src/renderer/app/services/data.service';
import { EnvironmentsService } from 'src/renderer/app/services/environments.service';
import { Store } from 'src/renderer/app/stores/store';

describe('OpenapiImportModalComponent', () => {
  let component: OpenapiImportModalComponent;
  let httpTesting: HttpTestingController;
  let loggerService: LoggerService;
  let dialogsService: DialogsService;
  let mainApiService: MainApiService;

  const modalPayload$ = new BehaviorSubject<any>(null);

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        {
          provide: UIService,
          useFactory: () => {
            const svc = new UIService();
            svc.getModalPayload$ = jest.fn().mockReturnValue(modalPayload$);
            return svc;
          }
        },
        LoggerService,
        EnvironmentsService,
        DialogsService,
        MainApiService,
        DataService,
        Store
      ]
    });

    TestBed.overrideComponent(OpenapiImportModalComponent, {
      set: { template: '<div></div>', styleUrls: [], imports: [] }
    });

    loggerService = TestBed.inject(LoggerService);
    dialogsService = TestBed.inject(DialogsService);
    mainApiService = TestBed.inject(MainApiService);

    const fixture = TestBed.createComponent(OpenapiImportModalComponent);
    component = fixture.componentInstance;
    httpTesting = TestBed.inject(HttpTestingController);
  });

  afterEach(() => {
    httpTesting.verify();
  });

  describe('Path A — URL fetch', () => {
    it('should set content and clear taskInProgress on successful fetch', () => {
      const specContent = '{"openapi":"3.0.0"}';

      component.importForm.get('url')!.setValue('https://example.com/spec.json');
      expect(component.taskInProgress()).toBe(true);

      const req = httpTesting.expectOne('https://example.com/spec.json');
      req.flush(specContent);

      expect(component.importForm.get('content')!.value).toBe(specContent);
      expect(component.taskInProgress()).toBe(false);
    });

    it('should set url invalid, log OPENAPI_IMPORT_URL_ERROR, and clear taskInProgress on HTTP error', () => {
      component.importForm
        .get('url')!
        .setValue('https://example.com/bad.json');
      expect(component.taskInProgress()).toBe(true);

      const req = httpTesting.expectOne('https://example.com/bad.json');
      req.error(new ProgressEvent('error'), { status: 404 });

      expect(component.importForm.get('url')!.hasError('invalid')).toBe(true);
      expect(loggerService.logMessage).toHaveBeenCalledWith(
        'error',
        'OPENAPI_IMPORT_URL_ERROR',
        expect.objectContaining({ error: expect.anything() })
      );
      expect(component.taskInProgress()).toBe(false);
    });

    it('should not trigger fetch for invalid URLs', () => {
      component.importForm.get('url')!.setValue('not-a-url');

      httpTesting.expectNone(() => true);
      expect(component.taskInProgress()).toBe(false);
    });

    it('should not trigger fetch for non-http URLs', () => {
      component.importForm.get('url')!.setValue('ftp://example.com/spec');

      httpTesting.expectNone(() => true);
      expect(component.taskInProgress()).toBe(false);
    });
  });

  describe('Path B — Browser FileReader', () => {
    let originalFileReader: typeof FileReader;

    beforeEach(() => {
      originalFileReader = global.FileReader;
    });

    afterEach(() => {
      global.FileReader = originalFileReader;
    });

    it('should set content and clear taskInProgress on successful read', () => {
      const specContent = 'openapi: "3.0.0"';
      let onloadHandler: (() => void) | null = null;

      global.FileReader = jest.fn().mockImplementation(() => ({
        readAsText: jest.fn(),
        result: specContent,
        set onload(fn: () => void) {
          onloadHandler = fn;
        },
        set onerror(_fn: () => void) {}
      })) as any;

      const file = new File([specContent], 'spec.yaml', {
        type: 'text/yaml'
      });
      component.importForm.get('file')!.setValue(file);
      expect(component.taskInProgress()).toBe(true);

      onloadHandler!();

      expect(component.importForm.get('content')!.value).toBe(specContent);
      expect(component.taskInProgress()).toBe(false);
    });

    it('should clear taskInProgress on FileReader error (bug fix)', () => {
      let onerrorHandler: (() => void) | null = null;

      global.FileReader = jest.fn().mockImplementation(() => ({
        readAsText: jest.fn(),
        error: new DOMException('Read failed'),
        set onload(_fn: () => void) {},
        set onerror(fn: () => void) {
          onerrorHandler = fn;
        }
      })) as any;

      const file = new File(['bad'], 'bad.yaml', { type: 'text/yaml' });
      component.importForm.get('file')!.setValue(file);
      expect(component.taskInProgress()).toBe(true);

      onerrorHandler!();

      expect(component.taskInProgress()).toBe(false);
      expect(component.importForm.get('content')!.value).toBe('');
    });

    it('should keep the subscription alive after error', () => {
      let onerrorHandler: (() => void) | null = null;
      let onloadHandler: (() => void) | null = null;

      const makeMockReader = (result: string, shouldFail: boolean) => ({
        readAsText: jest.fn(),
        result,
        error: shouldFail ? new DOMException('fail') : null,
        set onload(fn: () => void) {
          onloadHandler = fn;
        },
        set onerror(fn: () => void) {
          onerrorHandler = fn;
        }
      });

      // First file: error
      global.FileReader = jest
        .fn()
        .mockImplementation(() => makeMockReader('', true)) as any;

      component.importForm
        .get('file')!
        .setValue(new File(['bad'], 'bad.yaml'));
      onerrorHandler!();
      expect(component.taskInProgress()).toBe(false);

      // Second file: success — subscription should still be alive
      const specContent = 'openapi: "3.0.0"';
      global.FileReader = jest
        .fn()
        .mockImplementation(() => makeMockReader(specContent, false)) as any;

      component.importForm
        .get('file')!
        .setValue(new File([specContent], 'good.yaml'));
      onloadHandler!();

      expect(component.importForm.get('content')!.value).toBe(specContent);
      expect(component.taskInProgress()).toBe(false);
    });
  });

  describe('Path C — Desktop readFile', () => {
    it('should set content and clear taskInProgress on successful read', fakeAsync(() => {
      const specContent = '{"openapi":"3.0.0"}';
      (dialogsService.showOpenDialog as jest.Mock).mockReturnValue(
        of(['/path/to/spec.json'])
      );
      (mainApiService.invoke as jest.Mock).mockResolvedValue(specContent);

      component.readFile();
      tick();

      expect(dialogsService.showOpenDialog).toHaveBeenCalledWith(
        'Import OpenAPI specification file',
        'openapi',
        false
      );
      expect(mainApiService.invoke).toHaveBeenCalledWith(
        'APP_READ_FILE',
        '/path/to/spec.json'
      );
      expect(component.importForm.get('content')!.value).toBe(specContent);
      expect(component.taskInProgress()).toBe(false);
    }));

    it('should log OPENAPI_IMPORT_READ_ERROR and clear taskInProgress on read error', fakeAsync(() => {
      const readError = new Error('Permission denied');
      (dialogsService.showOpenDialog as jest.Mock).mockReturnValue(
        of(['/path/to/spec.json'])
      );
      (mainApiService.invoke as jest.Mock).mockRejectedValue(readError);

      component.readFile();
      tick();

      expect(loggerService.logMessage).toHaveBeenCalledWith(
        'error',
        'OPENAPI_IMPORT_READ_ERROR',
        expect.objectContaining({ error: readError })
      );
      expect(component.taskInProgress()).toBe(false);
    }));

    it('should clear taskInProgress when dialog is cancelled', () => {
      (dialogsService.showOpenDialog as jest.Mock).mockReturnValue(of(null));

      component.readFile();

      expect(component.taskInProgress()).toBe(false);
      expect(component.importForm.get('content')!.value).toBe('');
    });
  });
});
