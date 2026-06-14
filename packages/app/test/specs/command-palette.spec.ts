import commandPalette from '../libs/command-palette';
import environments from '../libs/environments';
import file from '../libs/file';
import modals from '../libs/modals';
import settings from '../libs/settings';

describe('Command Palette', () => {
  it('should open and start the environment', async () => {
    await environments.open('basic-data');
  });

  it('should open the command palette when the shortcut is pressed', async () => {
    await commandPalette.open();
    await commandPalette.assertVisible();
  });

  it('should filter commands when text is entered into the search box', async () => {
    await commandPalette.search('Zoom');
    await commandPalette.countCommands(3);
  });

  it('should execute the selected command when it is clicked', async () => {
    await commandPalette.search('Open Application');
    await commandPalette.countCommands(3);
    await commandPalette.executeCommandClick(3);
    await commandPalette.assertVisible(true);
    await settings.assertVisible();
    await modals.close();
  });

  it('should filter out recent commands whose IDs do not match any generated command', async () => {
    // Close the settings modal first
    await modals.close();

    // Inject non-existent command IDs into the recent commands list.
    // editSettingsAndReload will persist the file and restart the Electron
    // session so the store picks up the modified settings.
    await file.editSettingsAndReload({
      commandPaletteRecentCommands: [
        'NON_EXISTENT_STALE_COMMAND_ID',
        'ANOTHER_FAKE_COMMAND'
      ]
    } as any);

    // After reload, re-open the environment so the command palette has
    // commands to show.
    await environments.open('basic-data');

    await commandPalette.open();
    await commandPalette.assertVisible();

    // Search for a specific command – only real commands should appear.
    await commandPalette.search('Reset zoom');
    await commandPalette.countCommands(1);

    // Clear search to list all commands, then verify stale IDs are absent.
    await commandPalette.search('');
    await browser.pause(200);

    const commandList = await commandPalette.commandsList;
    const items = await commandList.$$('.list-group-item');
    for (const item of items) {
      const id = await item.getAttribute('id');
      // Recent items get a "-recent" suffix, non-recent use the raw ID.
      expect(id).not.toContain('NON_EXISTENT_STALE_COMMAND_ID');
      expect(id).not.toContain('ANOTHER_FAKE_COMMAND');
    }
  });
});
