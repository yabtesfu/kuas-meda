import { router } from "expo-router";
import { ChevronRight } from "lucide-react-native";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, StyleSheet, View } from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";

import { GroupCard } from "@/components/group-card";
import { Txt } from "@/components/ui";
import { useAuth } from "@/lib/auth";
import { useGroupsHome } from "@/lib/groups";
import { radius, space, useColors } from "@/theme";

export default function Groups() {
  const c = useColors();
  const { account } = useAuth();
  const { data, error, refreshing, refresh } = useGroupsHome(account!.id);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: c.canvas }]} edges={["top"]}>
      <ScrollView
        contentContainerStyle={styles.content}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={refresh} tintColor={c.accent} />}>
        <View style={styles.head}>
          <Txt variant="display">Groups</Txt>
          <Txt variant="muted">Find players to play with, or a group that needs one more.</Txt>
        </View>

        {!data && !error ? (
          <ActivityIndicator color={c.accent} style={styles.loading} />
        ) : error ? (
          <Txt variant="title" style={styles.center}>
            {error}
          </Txt>
        ) : (
          data && (
            <>
              {data.myGroup && (
                <View style={styles.block}>
                  <Txt variant="section">Your group</Txt>
                  <GroupCard group={data.myGroup} />
                </View>
              )}

              {data.requests.length > 0 && (
                <View style={styles.block}>
                  <Txt variant="section">Your requests</Txt>
                  {data.requests.map((a) => (
                    <Pressable
                      key={a.id}
                      accessibilityRole="button"
                      disabled={!a.group}
                      onPress={() => a.group && router.push(`/groups/${a.group.id}`)}
                      style={({ pressed }) => [
                        styles.request,
                        { backgroundColor: pressed ? c.raised : c.card, borderColor: c.hairline },
                      ]}>
                      <View style={styles.flex}>
                        <Txt variant="title" numberOfLines={1}>
                          {a.group?.title ?? "Group removed"}
                        </Txt>
                        <Txt variant="caption">Waiting for the owner to answer</Txt>
                      </View>
                      <ChevronRight size={18} color={c.muted} strokeWidth={2} />
                    </Pressable>
                  ))}
                </View>
              )}

              <View style={styles.block}>
                <Txt variant="section">
                  {data.open.length === 1 ? "1 group looking for players" : `${data.open.length} groups looking for players`}
                </Txt>
                {data.open.length === 0 ? (
                  <Txt variant="muted">No group is looking for players right now. Pull down to check again.</Txt>
                ) : (
                  data.open.map((g) => <GroupCard key={g.id} group={g} />)
                )}
              </View>
            </>
          )
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: space.lg, gap: space.xl, paddingBottom: space.xxl },
  head: { gap: space.xs, marginTop: space.sm },
  loading: { marginTop: 48 },
  center: { textAlign: "center", marginTop: 48 },
  block: { gap: space.sm },
  request: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    borderWidth: 1,
    borderRadius: radius.card,
    padding: space.lg,
  },
  flex: { flex: 1, gap: 2 },
});
