import React from 'react';
import {renderWithIntl} from '../../helpers/intl-helpers.jsx';
import MenuBar from '../../../src/components/menu-bar/menu-bar';
import {menuInitialState} from '../../../src/reducers/menus';
import {LoadingState} from '../../../src/reducers/project-state';
import {DEFAULT_MODE} from '../../../src/lib/settings/color-mode';
import {fireEvent, render} from '@testing-library/react';
import {IntlProvider} from 'react-intl';

import {PLATFORM} from '../../../src/lib/platform';

import configureStore from 'redux-mock-store';
import {Provider} from 'react-redux';
import VM from '@scratch/scratch-vm';
import {MenuRefProvider} from '../../../src/contexts/menu-ref-context.jsx';

describe('MenuBar Component', () => {
    const store = configureStore()({
        locales: {
            isRtl: false,
            locale: 'en-US'
        },
        scratchGui: {
            alerts: {
                alertsList: []
            },
            menus: menuInitialState,
            projectChanged: false,
            projectState: {
                loadingState: LoadingState.NOT_LOADED
            },
            settings: {
                colorMode: DEFAULT_MODE
            },
            timeTravel: {
                year: 'NOW'
            },
            vm: new VM(),
            platform: {
                platform: PLATFORM.WEB
            }
        }
    });

    const getComponent = function (props = {}) {
        return (<Provider store={store}>
            <MenuRefProvider>
                <MenuBar {...props} />
            </MenuRefProvider>
        </Provider>);
    };

    test('menu bar with no About handler has no About button', () => {
        const {container} = renderWithIntl(getComponent());
        const button = container.querySelector('button[aria-label="About menu"]');
        expect(button).toBeFalsy();
    });

    describe('save status', () => {
        const changedStore = configureStore()({
            ...store.getState(),
            scratchGui: {
                ...store.getState().scratchGui,
                alerts: {alertsList: []},
                projectChanged: true
            }
        });
        const changedMenuBar = props => (
            <IntlProvider locale="en">
                <Provider store={changedStore}>
                    <MenuRefProvider>
                        <MenuBar {...props} />
                    </MenuRefProvider>
                </Provider>
            </IntlProvider>
        );
        const renderChanged = props => render(changedMenuBar(props));

        test('with canSave and a changed project, the menu bar shows Save Now', () => {
            const {queryByText} = renderChanged({canSave: true});
            expect(queryByText('Save Now')).toBeTruthy();
        });

        test('with a saveStatusRef, the menu bar gives the app an element in place of Save Now', () => {
            const saveStatusRef = jest.fn();
            const {queryByText} = renderChanged({canSave: true, saveStatusRef});
            expect(queryByText('Save Now')).toBeFalsy();
            expect(saveStatusRef).toHaveBeenCalledTimes(1);
            const element = saveStatusRef.mock.calls[0][0];
            expect(element).toBeInstanceOf(HTMLElement);
            expect(element.isConnected).toBe(true);
        });

        test('the app\'s own content in the element stays through a re-render', () => {
            let slot;
            const saveStatusRef = element => {
                if (element) {
                    slot = element;
                    element.textContent = 'Saved to your Pod';
                }
            };
            const {rerender, getByText} = renderChanged({saveStatusRef});
            rerender(changedMenuBar({saveStatusRef, projectTitle: 'Renamed'}));
            expect(getByText('Saved to your Pod')).toBe(slot);
        });
    });

    test('menu bar with an About handler has an About button', () => {
        const onClickAbout = jest.fn();
        const {container} = renderWithIntl(getComponent({onClickAbout}));
        const button = container.querySelector('button[aria-label="About menu"]');
        expect(button).toBeTruthy();
    });

    describe('Save to your computer button', () => {
        const findSaveToComputerButton = container =>
            Array.from(container.querySelectorAll('button'))
                .find(button => button.textContent === 'Save to your computer');

        test('is absent by default', () => {
            const {container} = renderWithIntl(getComponent());
            expect(findSaveToComputerButton(container)).toBeFalsy();
        });

        test('is shown when showSaveToComputer is set and canSave is not', () => {
            const {container} = renderWithIntl(getComponent({showSaveToComputer: true}));
            expect(findSaveToComputerButton(container)).toBeTruthy();
        });

        test('defers to the online save status when canSave is set', () => {
            const {container} = renderWithIntl(getComponent({canSave: true, showSaveToComputer: true}));
            expect(findSaveToComputerButton(container)).toBeFalsy();
        });

        test('clicking it saves the project and reports telemetry', () => {
            const onProjectTelemetryEvent = jest.fn();
            const saveProjectSb3 = jest.spyOn(store.getState().scratchGui.vm, 'saveProjectSb3')
                .mockReturnValue(new Promise(() => {}));
            const {container} = renderWithIntl(getComponent({
                showSaveToComputer: true,
                onProjectTelemetryEvent
            }));

            fireEvent.click(findSaveToComputerButton(container));
            expect(saveProjectSb3).toHaveBeenCalledTimes(1);
            expect(onProjectTelemetryEvent).toHaveBeenCalledWith('projectDidSave', expect.anything());
            saveProjectSb3.mockRestore();
        });
    });

    describe('My Stuff / My Dashboard button', () => {
        const getLoggedInComponent = accountMenuOptions => getComponent({
            username: 'someone',
            accountMenuOptions: {
                canHaveSession: true,
                ...accountMenuOptions
            }
        });

        test('shows the My Stuff button when only myStuffUrl is set', () => {
            const {container} = renderWithIntl(getLoggedInComponent({myStuffUrl: '/mystuff'}));
            expect(container.querySelector('a[aria-label="My Stuff"]').getAttribute('href')).toBe('/mystuff');
            expect(container.querySelector('a[aria-label="My Dashboard"]')).toBeFalsy();
        });

        test('shows the My Dashboard button instead of My Stuff when dashboardUrl is set', () => {
            const {container} = renderWithIntl(getLoggedInComponent({
                myStuffUrl: '/mystuff',
                dashboardUrl: '/dashboard'
            }));
            expect(container.querySelector('a[aria-label="My Dashboard"]').getAttribute('href')).toBe('/dashboard');
            expect(container.querySelector('a[aria-label="My Stuff"]')).toBeFalsy();
        });

        test('shows neither button when no URL is set', () => {
            const {container} = renderWithIntl(getLoggedInComponent({}));
            expect(container.querySelector('a[aria-label="My Stuff"]')).toBeFalsy();
            expect(container.querySelector('a[aria-label="My Dashboard"]')).toBeFalsy();
        });
    });

    describe('triggering About button handler', () => {
        test('clicking on About button calls the handler', () => {
            const onClickAbout = jest.fn();
            const {container} = renderWithIntl(getComponent({onClickAbout}));
            const button = container.querySelector('button[aria-label="About menu"]');
    
            fireEvent.click(button);
            expect(onClickAbout).toHaveBeenCalledTimes(1);
        });
    
        test('not clicking on About button does not call the handler', () => {
            const onClickAbout = jest.fn();
            const {container} = renderWithIntl(getComponent({onClickAbout}));
            const button = container.querySelector('button[aria-label="About menu"]');
    
            expect(onClickAbout).toHaveBeenCalledTimes(0);
        });
    });

    test('menu bar shows the logo it is given', () => {
        const logo = 'data:image/svg+xml,%3Csvg%20xmlns%3D%22http%3A%2F%2Fwww.w3.org%2F2000%2Fsvg%22%2F%3E';
        const {container} = renderWithIntl(getComponent({logo}));
        expect(container.querySelector('#logo_img').getAttribute('src')).toBe(logo);
    });

    describe('Save now handled by the embedding app', () => {
        const fileMenuProps = {
            canManageFiles: true,
            canCreateCopy: false,
            canRemix: false,
            onStartSelectingFileUpload: () => {}
        };
        const openFileMenu = container => {
            fireEvent.click(container.querySelector('[aria-label="File menu"]'));
        };

        test('without canSave or an onClickSave handler, there is no Save now item', () => {
            const {container, queryByText} = renderWithIntl(getComponent(fileMenuProps));
            openFileMenu(container);
            expect(queryByText('Save now')).toBeFalsy();
        });

        test('with an onClickSave handler, Save now calls it', () => {
            const onClickSave = jest.fn();
            const {container, getByText} = renderWithIntl(getComponent({...fileMenuProps, onClickSave}));
            openFileMenu(container);
            fireEvent.click(getByText('Save now'));
            expect(onClickSave).toHaveBeenCalledTimes(1);
        });

        test('with an onClickSave handler, Ctrl/Cmd+S calls it', () => {
            const onClickSave = jest.fn();
            renderWithIntl(getComponent({onClickSave}));
            fireEvent.keyDown(document, {key: 's', ctrlKey: true, metaKey: true});
            expect(onClickSave).toHaveBeenCalledTimes(1);
        });
    });
});
