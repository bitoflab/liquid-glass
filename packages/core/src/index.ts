// Framework-free core of Liquid Glass: the WebGL2 engine, the materials,
// anchoring, small DOM helpers and icon data. The styles are in `./style.css`.
// The Vue and React packages build on it.

export {
  attachGlass,
  glassSupported,
  joinGroup,
  wake,
  setGlassSettings,
  onGlassSettings,
  Surface,
  MAX_MEMBERS,
  refreshLive,
  type GlassHandle,
  type GroupOptions,
  type SurfaceOptions,
} from './engine/engine'
export {
  glassSettings,
  parseColor,
  resolveLook,
  type GlassLook,
  type GlassMaterial,
  type GlassOptions,
  type GlassSettings,
  type GlassTail,
  type GlassTheme,
} from './engine/materials'
export { FIT_HEIGHT, anchor, panelSize, type AnchorResult, type Placement } from './anchor'
export { capture, focusBack, focusOverlay, holdPageScroll, keysFor, menuKeyNav, scrimDim } from './dom'
export { ICONS, iconAttrs, type IconData } from './icons'
export { morphEnter, morphLeave } from './morph'
export { floats, trackLargeTitle, type LargeTitleState } from './largeTitle'
export { trackScrollDown, trackScrollEdges, type ScrollEdges } from './scroll'
export { COLOR_GRID, opaque, parseCss, sameRgb, spectrumAt, spectrumPos, SPECTRUM_BACKGROUND, toHex, type Rgba } from './color'
export { attachSwipe, type SwipeController, type SwipeOptions, type SwipeSide } from './swipe'
export { attachPull, type PullController, type PullOptions } from './pull'
export { contentBox, trackSelection } from './selection'
export { dayOnly, monthCells, monthNames, sameDay, unitLabel, weekdayNames, weekStart, type CalendarDay } from './calendar'
export { clearMatches, findInText, findRanges, paintMatches, replaceInText, revealRange, type FindOptions, type TextMatch } from './find'
export { pageAt, scrollToPage, trackPages } from './carousel'
export { formatTime } from './media'
export { coverMotion, dragToDismiss, type DragToDismiss } from './cover'
export { isTextEntry, watchFieldFocus, watchKeyboard, type FieldTarget } from './keyboard'
export { COMPASS_NORTH, COMPASS_TICKS, MAP_LABELS, isTurned, nextTracking, type MapControlLabels, type MapTracking } from './map'
export { bindCombobox, resolveInput, suggestionAnchor, syncCombobox, type ComboboxHandlers } from './suggest'
export { viewerGestures, viewerMotion, viewTransformCss, type ViewTransform, type ViewerGestureOptions, type ViewerGestures } from './viewer'
export { holdGesture, sliderDrag, snapValue, stretchOrigin, type HoldGesture, type SliderDrag } from './control'
export { KEYPAD, PASSCODE_LABELS, passcodeKey, shake, type KeypadKey, type PasscodeLabels } from './passcode'
export { attachReorder, type ReorderController, type ReorderOptions } from './reorder'
export { autoGrow, isSendKey } from './composer'
export { NOTIFICATION_LABELS, createFlip, groupNotifications, stackSummary, type Flip, type GlassNotification, type NotificationGroup, type NotificationLabels } from './notifications'
export { scrollStackTo, stackPage, trackStack } from './widget'
export { FOLDER_PAGE, folderMotion, hudTimer, scrollFolderTo, trackFolder } from './home'
export { REACTIONS, REACTION_LABELS, fitReactions, reactionItems, reactionKey, type ReactionItem, type ReactionLabels } from './reactions'
export { loupeGesture, loupePlace, type LoupeGesture, type LoupePlace } from './loupe'
export { formatCountdown } from './activity'
export { filterKey } from './filter'
export { sliderKey } from './range'
export { DOWNLOAD_LABELS, type DownloadLabels, type DownloadState } from './download'
export { matchShortcut, spotlightMatch, spotlightSections, type SpotlightMatchable, type SpotlightSection } from './spotlight'
export { ADDRESS_LABELS, displayHost, type AddressLabels } from './address'
export { scrollState, scrollToFraction, trackScroll, type ScrollState } from './scrollIndicator'
export { rovingKey, type RovingOptions } from './roving'
export { ariaShortcut, formatShortcut, isApple, matchMenuShortcut, placeMenu, type MenuPlace } from './menubar'
export { WINDOW_LABELS, WINDOW_TILES, tileKey, windowTiles, type TileLayout, type WindowControlLabels, type WindowControlLabelsPatch, type WindowTile } from './windowControls'
export { TABSTRIP_LABELS, attachTabReorder, moveItem, tabAfterClose, type TabReorderController, type TabReorderOptions, type TabStripLabels } from './tabstrip'
export { LOCK_SCREEN_LABELS, clockTime, liftGesture, lockClock, msToNextMinute, unlockDuration, type LiftGesture, type LiftOptions, type LiftPointer, type LockScreenLabels } from './lockScreen'
export { CALL_LABELS, DIALPAD, dialKey, type CallLabels } from './call'
export { TIMER_RING_LABELS, countdown, type Countdown, type TimerRingLabels } from './timerRing'
export { CAMERA_LABELS, CAMERA_MODES, CAMERA_VIDEO_MODES, CAMERA_ZOOMS, ZOOM_DIAL_STEP, cameraTime, centerChild, centeredChild, shutterFlash, trackCentered, zoomDialX, zoomDrag, zoomStop, zoomText, type CameraLabels } from './camera'
export { RECORDER_LABELS, createRecorder, formatRecordTime, type Recorder, type RecorderLabels, type RecorderOptions, type RecorderState } from './recorder'
export { COLOR_TOOLS, DRAWING_TOOLS, TOOL_PICKER_LABELS, TOOL_SHAPES, type DrawingTool, type ToolPickerLabels, type ToolShape } from './toolPicker'
export { KEYBOARD_LABELS, KEYBOARD_ROWS, capitalizes, createKeyboard, deleteBackward, insertText, keyboardField, keyboardRows, keyChar, nearestKey, nextShift, startsSentence, tabKey, textBeforeCaret, type KeyboardController, type KeyboardKey, type KeyboardLabels, type KeyboardLayer, type KeyboardOptions, type KeyboardState, type KeyboardSwitcher, type KeyPreview, type ReturnKeyType, type ShiftState } from './softKeyboard'
export { FORMAT_LABELS, LIST_STYLES, PARAGRAPH_STYLES, TEXT_STYLES, TEXT_STYLE_MARKS, execFormat, formatColor, nextFormat, readFormat, revealInRow, sameColor, type FormatColor, type FormatCommand, type FormatLabels, type ListStyle, type ParagraphStyle, type TextFormat, type TextStyle } from './format'
export { STOPWATCH_LABELS, createStopwatch, formatStopwatch, lapExtremes, type Stopwatch, type StopwatchLabels } from './stopwatch'
export { TEXT_FONTS, TEXT_SETTINGS, TEXT_SETTINGS_LABELS, TEXT_SIZES, TEXT_THEMES, stepTextSize, textSettingsStyle, type TextFont, type TextSettings, type TextSettingsLabels, type TextSettingsStyle, type TextTheme, type TextThemeColors } from './textSettings'
export { ALARM_LABELS, type AlarmLabels } from './alarm'
export { DIAL_SPACING, bump, dialCrossed, dialDrag, dialText, dialValueKey, type DialDrag, type DialDragOptions } from './dial'
export { TRIMMER_LABELS, trimKey, trimRound, trimmerFrames, videoFrames, type TrimmerLabels } from './trimmer'
export { THUMBNAIL_MAX_ASPECT, THUMBNAIL_STRIP_LABELS, thumbnailAspect, thumbnailFollow, thumbnailOffset, thumbnailPitch, type ThumbnailItem, type ThumbnailStripLabels } from './thumbnailStrip'
export { WINDOW_KEYS, WINDOW_RAISE_EVENT, clampFrame, dragBlocked, frameDrag, moveFrame, raiseWindow, resizeFrame, sameFrame, tileFrame, windowKey, type FrameDrag, type FrameDragOptions, type FramePointer, type WindowFrame, type WindowSize } from './appWindow'
export { PATH_BAR_LABELS, measureRow, pathCollapse, type PathBarLabels } from './pathBar'
export { SPLIT_VIEW_LABELS, splitStep, type SplitColumn, type SplitViewLabels } from './splitView'
export { EMOJI_CATEGORIES, EMOJI_FREQUENT, EMOJI_LABELS, SKIN_TONES, addRecent, baseEmoji, deleteEmoji, emojiGridKey, emojiItem, emojiLabels, emojiSectionAt, scrollToEmojiSection, searchEmoji, withTone, type EmojiCategory, type EmojiCategoryId, type EmojiItem, type EmojiLabels, type EmojiLabelsPatch } from './emoji'
export { STATUS_BAR_LABELS, batteryPercent, batteryState, signalBars, statusBarSummary, type StatusBarLabels, type StatusBarState } from './statusBar'
export { MARQUEE_GAP, NOW_PLAYING_LABELS, trackMarquee, type NowPlayingLabels } from './nowPlaying'
export { WRITING_TOOLS_FORMATS, WRITING_TOOLS_LABELS, WRITING_TOOLS_MAIN, WRITING_TOOLS_TONES, addVersion, stepVersion, type WritingToolsAction, type WritingToolsLabels, type WritingVersions } from './writingTools'
export { ASSISTANT_LABELS, streamText, type AssistantLabels, type StreamChunk, type StreamState } from './assistant'
export { TRANSLATE_CODES, TRANSLATE_LABELS, languageName, translateLanguages, type TranslateLabels, type TranslateLanguage } from './translate'
export { CONNECTIVITY, CONNECTIVITY_TOGGLES, CONTROL_CENTER_LABELS, dragPasses, scrollToVerticalPage, toggleConnectivity, verticalDrag, verticalPageAt, type Connectivity, type ConnectivityKey, type ControlCenterLabels, type VerticalDragOptions } from './controlCenter'
export { REVIEW_PROMPT_LABELS, REVIEW_STARS, ratingKey, starAt, type ReviewPromptLabels } from './reviewPrompt'
export { APP_CLIP_LABELS, type AppClipLabels } from './appClip'
export { CROPPER_LABELS, CROP_ASPECTS, CROP_HANDLES, aspectOrientation, clampCrop, cropFits, cropFrame, cropGesture, cropHandleKey, cropImageTransform, cropRatio, cropToCanvas, cropTurnMotion, fitCrop, flipCrop, frameCrop, largestCrop, orientedSize, panCrop, quarterTurn, resizeCropFrame, sameCrop, turnAspect, turnCropLeft, zoomCrop, type CropBox, type CropCanvasOptions, type CropGestureOptions, type CropHandle, type CropperLabels, type CropRect, type CropSize, type CropState, type CropView } from './crop'
export { PHOTO_PICKER_LABELS, gridColumns, photoCollections, photoGridKey, searchPhotos, setPhoto, togglePhoto, type PhotoCollection, type PhotoItem, type PhotoPickerLabels } from './photoPicker'
export { PLACE_ACTIONS, PLACE_CARD_LABELS, placeCan, placeRating, shortCount, type Place, type PlaceActionId, type PlaceCardLabels } from './place'
export { CALC_CLEAR, CALC_DIGITS, CALC_PAD, CALCULATOR_LABELS, attachCalcSwipe, calcClearKey, calcDisplay, calcFormat, calcKey, calcKeyFor, calcSet, calcValue, fitCalcDisplay, type CalcKey, type CalcOperator, type CalcPadKey, type CalcPending, type CalcState, type CalculatorLabels } from './calculator'
export { HOME_COLUMNS, HOME_PAGE, HOME_ROWS, HOME_SCREEN_LABELS, attachHomeGestures, homeCell, homeFind, homeKeyTarget, homeMove, homeRemove, isHomeFolder, type HomeApp, type HomeFolder, type HomeGestureOptions, type HomeGestures, type HomeItem, type HomeScreenLabels, type HomeSpot } from './homeScreen'
export { POWER_OFF_LABELS, type PowerOffLabels } from './powerOff'
export { FORM_LABELS, checkRules, createForm, focusField, isEmptyValue, ruleRuns, type FormController, type FormError, type FormFieldEntry, type FormFieldHandle, type FormFieldStatus, type FormLabels, type FormOptions, type FormRule, type FormTrigger } from './form'
export { CODE_FIELD_LABELS, codeCaret, codeInput, type CodeFieldLabels } from './codeField'
export { NUMBER_KEYBOARD_LABELS, decimalSeparator, numberKeyMove, numberKeys, numberKeyValue, shuffleDigits, type NumberKey, type NumberKeyboardLabels, type NumberKeyboardLayout, type NumberKeysOptions } from './numberKeyboard'
export { CASCADER_LABELS, cascaderFields, cascaderPath, slideLevel, type CascaderFieldNames, type CascaderLabels, type CascaderOption, type CascaderValue } from './cascader'
export { UPLOADER_LABELS, acceptsFile, dragHasFiles, fileOversize, formatFileSize, isImageItem, previewUrls, readFiles, uploaderId, uploaderName, type PreviewUrls, type ReadFilesOptions, type ReadFilesResult, type UploaderItem, type UploaderLabels, type UploadStatus } from './uploader'
export { STEPS_LABELS, stepState, type StepItem, type StepsLabels, type StepState } from './steps'
export { allowTabChange, attachTabTrack, centerTab, tabValue, trackStuck, type TabTrack, type TabTrackOptions } from './tabs'
export { INFINITE_LIST_LABELS, attachInfinite, scrollParent, type InfiniteController, type InfiniteListLabels, type InfiniteOptions } from './infiniteList'
export { SKELETON_LABELS, attachRedact, cssLength, redactBars, skeletonRowWidth, type SkeletonLabels } from './skeleton'
export { RATING_LABELS, ratingFill, type RatingLabels, type RatingOptions } from './rating'
export { TAG_LABELS, type TagLabels, type TagType } from './tag'
export { dropdownArea, type DropdownArea, type DropdownOption } from './dropdown'
export { SIGNATURE_LABELS, createSignaturePad, signatureBounds, signatureWidth, type SignatureExportOptions, type SignatureLabels, type SignaturePad, type SignaturePadOptions, type SignaturePoint, type SignatureStroke } from './signature'
export { createNumberText, formatNumberText, numberTextCells, numberTextDirection, type NumberTextCell, type NumberTextDirection, type NumberTextFormat, type NumberTextRoller, type NumberTextRollOptions } from './numberText'
export { BAR_BUTTON_TINTS, gridKey, namedIcon, type BarButtonType, type IconName } from './grid'
export { SUBMIT_BAR_LABELS, currencyDigits, formatPrice, priceValue, type PriceFormat, type SubmitBarLabels } from './submitBar'
export { animateHeight, clampText, ellipsisText, watchTextBox, type ClampOptions, type EllipsisPosition } from './expandableText'
export { COUNTDOWN_LABELS, countdownSegments, countdownTime, createCountdown, type CountdownClock, type CountdownLabels, type CountdownSegment, type CountdownTime, type CountdownToken } from './countdown'
export { BACK_TOP_LABELS, attachStatusBarTap, scrollTarget, scrollToTop, scrollTopOf, tabBarLift, trackScrollPast, type BackTopLabels } from './backTop'
