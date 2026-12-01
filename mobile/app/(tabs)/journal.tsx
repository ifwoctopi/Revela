import React, { useState, useRef, useEffect } from 'react';
import { Ionicons } from '@expo/vector-icons';
import {
  Keyboard,
  KeyboardAvoidingView,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from 'react-native';
import { useQuery } from '@powersync/react-native';
import { theme } from '../../constants/theme';
import { JournalEntry } from '../../types/journal';
import { PressableScale } from '../../components/motion';
import { Card, ScreenHeader, SectionTitle, type IconName } from '../../components/ui';
import { powersync } from '../../src/powersync/database';
import { migrateLegacyStorageToPowerSync } from '../../src/powersync/migratelegacystorage';

const SLEEP_LABELS: Record<string, string> = {
  under_5: '<5h',
  '5_7': '5–7h',
  '7_9': '7–9h',
  '9_plus': '9h+',
};

interface JournalRow {
  id: string;
  created_at: string;
  sleep: string | null;
  stress: string | null;
  routine_status: string | null;
  notes: string | null;
}

function Choice({ label, on, press }: { label: string; on: boolean; press: () => void }) {
  return (
    <TouchableOpacity onPress={press} style={[s.choice, on && s.on]}>
      <Text style={[s.choiceT, on && s.onT]}>{label}</Text>
    </TouchableOpacity>
  );
}

function Field({
  icon,
  label,
  children,
}: {
  icon: IconName;
  label: string;
  children: React.ReactNode;
}) {
  return (
    <View style={s.field}>
      <View style={s.fieldHead}>
        <Ionicons name={icon} size={20} color={theme.colors.text} />
        <Text style={s.head}>{label}</Text>
      </View>
      <View style={s.choices}>{children}</View>
    </View>
  );
}

export default function Journal() {
  const [sleep, setSleep] = useState<string>('5_7');
  const [stress, setStress] = useState<string>('medium');
  const [routine, setRoutine] = useState<string>('partial');
  const [notes, setNotes] = useState('');
  const [saved, setSaved] = useState(false);

  const scroll = useRef<ScrollView>(null);
  const notesY = useRef(0);
  const notesFocused = useRef(false);

  const { data: entries } = useQuery<JournalRow>(
    'SELECT id, created_at, sleep, stress, routine_status, notes FROM journal_entries ORDER BY created_at DESC'
  );

  useEffect(() => {
    migrateLegacyStorageToPowerSync().catch(() => {});
  }, []);

  useEffect(() => {
    const sub = Keyboard.addListener('keyboardDidShow', () => {
      if (notesFocused.current) {
        scroll.current?.scrollTo({ y: Math.max(0, notesY.current - 12), animated: true });
      }
    });
    return () => sub.remove();
  }, []);

  async function save() {
    const id = `journal_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`;
    const createdAt = new Date().toISOString();
    const trimmedNotes = notes.trim();
    const payload = JSON.stringify({
      id,
      createdAt,
      sleep,
      stress,
      routineStatus: routine,
      notes: trimmedNotes,
    });

    await powersync.execute(
      `INSERT INTO journal_entries (id, created_at, scan_id, sleep, stress, routine_status, notes, payload)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
      [id, createdAt, null, sleep, stress, routine, trimmedNotes, payload]
    );

    setNotes('');
    setSaved(true);
  }

  return (
    <SafeAreaView style={s.safe}>
      <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
        <ScrollView ref={scroll} contentContainerStyle={s.c}>
          <ScreenHeader kicker="SKIN LOG" title="Daily Journal" />

          <View style={s.form}>
            <Field icon="moon-outline" label="Sleep">
              {(Object.entries(SLEEP_LABELS) as Array<[JournalEntry['sleep'], string]>).map(
                ([v, l]) => (
                  <Choice
                    key={v}
                    label={l}
                    on={sleep === v}
                    press={() => {
                      setSaved(false);
                      setSleep(v);
                    }}
                  />
                )
              )}
            </Field>

            <Field icon="pulse-outline" label="Stress Level">
              {(['low', 'medium', 'high'] as const).map((v) => (
                <Choice
                  key={v}
                  label={v}
                  on={stress === v}
                  press={() => {
                    setSaved(false);
                    setStress(v);
                  }}
                />
              ))}
            </Field>

            <Field icon="flask-outline" label="Routine completion">
              {(['complete', 'partial', 'missed'] as const).map((v) => (
                <Choice
                  key={v}
                  label={v}
                  on={routine === v}
                  press={() => {
                    setSaved(false);
                    setRoutine(v);
                  }}
                />
              ))}
            </Field>

            <View
              onLayout={(e) => {
                notesY.current = e.nativeEvent.layout.y;
              }}
            >
              <Text style={s.head}>Notes</Text>
              <TextInput
                onFocus={() => {
                  notesFocused.current = true;
                }}
                onBlur={() => {
                  notesFocused.current = false;
                }}
                multiline
                value={notes}
                onChangeText={(t) => {
                  setSaved(false);
                  setNotes(t);
                }}
                placeholder="Anything worth remembering today?"
                placeholderTextColor={theme.colors.mutedText}
                style={s.input}
              />
            </View>

            <PressableScale onPress={save} disabled={saved}>
              <View style={[s.button, saved && s.disabled]}>
                <Text style={s.buttonText}>{saved ? 'Entry saved' : 'Save journal entry'}</Text>
              </View>
            </PressableScale>
          </View>

          {entries && entries.length > 0 ? <SectionTitle>Recent entries</SectionTitle> : null}

          {entries &&
            entries.slice(0, 5).map((x) => (
              <Card key={x.id}>
                <Text style={{ fontWeight: 'bold', fontSize: 16, color: theme.colors.text, marginBottom: 4 }}>
                  {new Date(x.created_at).toLocaleDateString(undefined, {
                    weekday: 'short',
                    month: 'short',
                    day: 'numeric',
                  })}
                </Text>
                {x.notes ? <Text style={{ color: theme.colors.text, marginBottom: 4 }}>{x.notes}</Text> : null}
                {x.sleep && x.stress ? (
                  <Text style={{ color: theme.colors.mutedText, fontSize: 12 }}>
                    Sleep: {SLEEP_LABELS[x.sleep] || x.sleep} | Stress: {x.stress}
                  </Text>
                ) : null}
              </Card>
            ))}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.background },
  c: { padding: 20, paddingBottom: 40, gap: 14 },
  form: { gap: 16 },
  field: { gap: 10 },
  fieldHead: { flexDirection: 'row', alignItems: 'center', gap: 10, marginBottom: 8 },
  head: { fontSize: 16, fontWeight: '900', color: theme.colors.text },
  choices: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  choice: {
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 99,
    borderWidth: 1,
    borderColor: theme.colors.border,
    backgroundColor: theme.colors.background,
  },
  on: { backgroundColor: theme.colors.primary, borderColor: theme.colors.primary },
  choiceT: { color: theme.colors.text, textTransform: 'capitalize' },
  onT: { color: theme.colors.cream, fontWeight: '900' },
  input: {
    minHeight: 90,
    textAlignVertical: 'top',
    backgroundColor: theme.colors.surface,
    borderWidth: 1,
    borderColor: theme.colors.border,
    borderRadius: 12,
    padding: 14,
    color: theme.colors.text,
    fontSize: 16,
  },
  button: {
    backgroundColor: theme.colors.primary,
    borderRadius: 16,
    padding: 16,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
    gap: 8,
  },
  disabled: { opacity: 0.6 },
  buttonText: { color: theme.colors.cream, fontSize: 16, fontWeight: '800' },
});