"use client";

import { useEffect, useState } from "react";
import { toast } from "react-toastify";
import { Card, CardContent } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import {
  User,
  Bell,
  Lock,
  Briefcase,
  Save,
  Loader2,
} from "lucide-react";
import {
  fetchCurrentUser,
  updateCurrentUser,
  changePassword,
} from "@/lib/api-client";

const JOB_TYPES = [
  { value: "Full-Time", label: "Full-time" },
  { value: "Contract", label: "Contract" },
  { value: "Part-Time", label: "Part-time" },
  { value: "Freelance", label: "Freelance" },
  { value: "Internship", label: "Internship" },
];

const WORK_ARRANGEMENTS = [
  { value: "Remote", label: "Remote" },
  { value: "Hybrid", label: "Hybrid" },
  { value: "On-site", label: "On-site" },
];

const NOTIFICATION_ITEMS = [
  {
    id: "newMatches",
    label: "New job matches",
    description: "Get notified when new jobs match your profile",
  },
  {
    id: "applications",
    label: "Application updates",
    description: "Updates on your job applications",
  },
  {
    id: "interviews",
    label: "Interview reminders",
    description: "Reminders 24 hours before interviews",
  },
  {
    id: "messages",
    label: "New messages",
    description: "Messages from recruiters and hiring managers",
  },
  {
    id: "pushMatches",
    label: "Push: job matches",
    description: "Instant notifications for new matches",
  },
  {
    id: "pushMessages",
    label: "Push: messages",
    description: "New messages and responses",
  },
];

const NOTIFICATIONS_KEY = "hustle:notification-prefs";

export default function SettingsPage() {
  const [isLoadingUser, setIsLoadingUser] = useState(true);
  const [isSavingProfile, setIsSavingProfile] = useState(false);
  const [isSavingPrefs, setIsSavingPrefs] = useState(false);
  const [isSavingNotifications, setIsSavingNotifications] = useState(false);
  const [isChangingPassword, setIsChangingPassword] = useState(false);

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [location, setLocation] = useState("");
  const [bio, setBio] = useState("");
  const [skills, setSkills] = useState("");

  const [jobType, setJobType] = useState("Full-Time");
  const [workArrangement, setWorkArrangement] = useState("Remote");
  const [minSalary, setMinSalary] = useState("");
  const [maxSalary, setMaxSalary] = useState("");
  const [locations, setLocations] = useState("");

  const [notifications, setNotifications] = useState<Record<string, boolean>>(
    Object.fromEntries(NOTIFICATION_ITEMS.map((item) => [item.id, true])),
  );

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  useEffect(() => {
    let cancelled = false;

    const loadUser = async () => {
      try {
        const user = await fetchCurrentUser();
        if (cancelled) return;
        const [first = "", ...rest] = (user.name || "").split(" ");
        setFirstName(first);
        setLastName(rest.join(" "));
        setEmail(user.email || "");
        setPhone(user.profile?.phone || "");
        setLocation(user.profile?.location?.city || "");
        setBio(user.profile?.bio || "");
        setSkills(
          (user.profile?.skills || [])
            .map((skill) => skill.name)
            .filter(Boolean)
            .join(", "),
        );
        setJobType(user.preferences?.jobTypes?.[0] || "Full-Time");
        setWorkArrangement(
          user.preferences?.workArrangements?.[0] || "Remote",
        );
        setMinSalary(
          user.preferences?.salaryRange?.min?.toString() || "",
        );
        setMaxSalary(
          user.preferences?.salaryRange?.max?.toString() || "",
        );
        setLocations(
          (user.preferences?.desiredLocations || [])
            .map((item) => item.city)
            .filter(Boolean)
            .join(", "),
        );
      } catch (err) {
        toast.error(
          err instanceof Error ? err.message : "Failed to load settings",
        );
      } finally {
        if (!cancelled) setIsLoadingUser(false);
      }
    };

    void loadUser();

    try {
      const stored = window.localStorage.getItem(NOTIFICATIONS_KEY);
      if (stored) {
        setNotifications((current) => ({
          ...current,
          ...(JSON.parse(stored) as Record<string, boolean>),
        }));
      }
    } catch {
      // Ignore malformed local preferences.
    }

    return () => {
      cancelled = true;
    };
  }, []);

  const handleSaveProfile = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSavingProfile(true);
    try {
      await updateCurrentUser({
        name: `${firstName} ${lastName}`.trim(),
        email,
        profile: {
          phone,
          location: { city: location },
          bio,
        },
      });
      toast.success("Profile updated");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update profile",
      );
    } finally {
      setIsSavingProfile(false);
    }
  };

  const handleSavePreferences = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSavingPrefs(true);
    try {
      await updateCurrentUser({
        profile: {
          skills: skills
            .split(",")
            .map((skill) => skill.trim())
            .filter(Boolean)
            .map((name) => ({ name })),
        },
        preferences: {
          jobTypes: [jobType],
          workArrangements: [workArrangement],
          desiredLocations: locations
            .split(",")
            .map((city) => city.trim())
            .filter(Boolean)
            .map((city) => ({ city })),
          salaryRange: {
            min: minSalary ? Number(minSalary) : undefined,
            max: maxSalary ? Number(maxSalary) : undefined,
            currency: "USD",
          },
        },
      });
      toast.success("Job preferences saved");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save preferences",
      );
    } finally {
      setIsSavingPrefs(false);
    }
  };

  const handleSaveNotifications = async (event: React.FormEvent) => {
    event.preventDefault();
    setIsSavingNotifications(true);
    try {
      window.localStorage.setItem(
        NOTIFICATIONS_KEY,
        JSON.stringify(notifications),
      );
      await updateCurrentUser({
        settings: {
          emailNotifications: notifications.applications ?? true,
          smsNotifications: notifications.pushMatches ?? false,
        },
      });
      toast.success("Notification preferences saved");
    } catch (err) {
      toast.error(
        err instanceof Error
          ? err.message
          : "Failed to save notification preferences",
      );
    } finally {
      setIsSavingNotifications(false);
    }
  };

  const handleChangePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    if (newPassword.length < 8) {
      toast.error("New password must be at least 8 characters.");
      return;
    }
    if (newPassword !== confirmPassword) {
      toast.error("New password and confirmation do not match.");
      return;
    }
    setIsChangingPassword(true);
    try {
      await changePassword(currentPassword, newPassword);
      toast.success("Password updated");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update password",
      );
    } finally {
      setIsChangingPassword(false);
    }
  };

  return (
    <div className="min-h-screen bg-background">
      <div className="relative overflow-hidden">
        <div className="absolute inset-0 dark:bg-grid-white/[0.02] bg-grid-black/[0.03]" />
        <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-12 relative">
          <div>
            <h1 className="text-4xl font-extrabold mb-2 tracking-tight">
              <span className="text-foreground">Settings</span>
            </h1>
            <p className="text-muted-foreground">
              Manage your account and preferences
            </p>
          </div>
        </div>
      </div>

      <div className="container mx-auto px-4 sm:px-6 lg:px-8 py-8">
        <Card className="bg-card border-border">
          <CardContent className="p-6">
            <Tabs defaultValue="profile">
              <TabsList className="grid w-full grid-cols-4 mb-6 bg-muted border border-border">
                <TabsTrigger
                  value="profile"
                  className="data-[state=active]:bg-accent data-[state=active]:text-accent-foreground text-muted-foreground"
                >
                  <User className="w-4 h-4 mr-2" />
                  <span className="hidden sm:inline">Profile</span>
                </TabsTrigger>
                <TabsTrigger
                  value="job"
                  className="data-[state=active]:bg-accent data-[state=active]:text-accent-foreground text-muted-foreground"
                >
                  <Briefcase className="w-4 h-4 mr-2" />
                  <span className="hidden sm:inline">Job Preferences</span>
                </TabsTrigger>
                <TabsTrigger
                  value="notifications"
                  className="data-[state=active]:bg-accent data-[state=active]:text-accent-foreground text-muted-foreground"
                >
                  <Bell className="w-4 h-4 mr-2" />
                  <span className="hidden sm:inline">Notifications</span>
                </TabsTrigger>
                <TabsTrigger
                  value="security"
                  className="data-[state=active]:bg-accent data-[state=active]:text-accent-foreground text-muted-foreground"
                >
                  <Lock className="w-4 h-4 mr-2" />
                  <span className="hidden sm:inline">Security</span>
                </TabsTrigger>
              </TabsList>

              <TabsContent value="profile" className="space-y-6">
                <form onSubmit={handleSaveProfile} className="space-y-6">
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label
                        htmlFor="firstName"
                        className="text-muted-foreground"
                      >
                        First Name
                      </Label>
                      <Input
                        id="firstName"
                        value={firstName}
                        onChange={(event) => setFirstName(event.target.value)}
                        disabled={isLoadingUser}
                        className="bg-muted border-border text-foreground placeholder:text-muted-foreground"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label
                        htmlFor="lastName"
                        className="text-muted-foreground"
                      >
                        Last Name
                      </Label>
                      <Input
                        id="lastName"
                        value={lastName}
                        onChange={(event) => setLastName(event.target.value)}
                        disabled={isLoadingUser}
                        className="bg-muted border-border text-foreground placeholder:text-muted-foreground"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="email" className="text-muted-foreground">
                      Email
                    </Label>
                    <Input
                      id="email"
                      type="email"
                      value={email}
                      onChange={(event) => setEmail(event.target.value)}
                      disabled={isLoadingUser}
                      className="bg-muted border-border text-foreground placeholder:text-muted-foreground"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="phone" className="text-muted-foreground">
                      Phone
                    </Label>
                    <Input
                      id="phone"
                      type="tel"
                      value={phone}
                      onChange={(event) => setPhone(event.target.value)}
                      disabled={isLoadingUser}
                      className="bg-muted border-border text-foreground placeholder:text-muted-foreground"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label
                      htmlFor="location"
                      className="text-muted-foreground"
                    >
                      Location
                    </Label>
                    <Input
                      id="location"
                      placeholder="City"
                      value={location}
                      onChange={(event) => setLocation(event.target.value)}
                      disabled={isLoadingUser}
                      className="bg-muted border-border text-foreground placeholder:text-muted-foreground"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="bio" className="text-muted-foreground">
                      Bio
                    </Label>
                    <Textarea
                      id="bio"
                      rows={4}
                      value={bio}
                      onChange={(event) => setBio(event.target.value)}
                      disabled={isLoadingUser}
                      className="bg-muted border-border text-foreground placeholder:text-muted-foreground"
                    />
                  </div>

                  <Button
                    type="submit"
                    disabled={isSavingProfile || isLoadingUser}
                    className="bg-cyan-500 hover:bg-cyan-600 text-white border-0"
                  >
                    {isSavingProfile ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4 mr-2" />
                    )}
                    Save Changes
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="job" className="space-y-6">
                <form onSubmit={handleSavePreferences} className="space-y-4">
                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label
                        htmlFor="minSalary"
                        className="text-muted-foreground"
                      >
                        Minimum Salary
                      </Label>
                      <Input
                        id="minSalary"
                        type="number"
                        value={minSalary}
                        onChange={(event) => setMinSalary(event.target.value)}
                        disabled={isLoadingUser}
                        className="bg-muted border-border text-foreground placeholder:text-muted-foreground"
                      />
                    </div>
                    <div className="space-y-2">
                      <Label
                        htmlFor="maxSalary"
                        className="text-muted-foreground"
                      >
                        Maximum Salary
                      </Label>
                      <Input
                        id="maxSalary"
                        type="number"
                        value={maxSalary}
                        onChange={(event) => setMaxSalary(event.target.value)}
                        disabled={isLoadingUser}
                        className="bg-muted border-border text-foreground placeholder:text-muted-foreground"
                      />
                    </div>
                  </div>

                  <div className="grid md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                      <Label htmlFor="jobType" className="text-muted-foreground">
                        Job Type
                      </Label>
                      <Select value={jobType} onValueChange={setJobType}>
                        <SelectTrigger
                          id="jobType"
                          className="bg-muted border-border text-foreground"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-popover border-border">
                          {JOB_TYPES.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                              {item.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                    <div className="space-y-2">
                      <Label
                        htmlFor="workType"
                        className="text-muted-foreground"
                      >
                        Work Type
                      </Label>
                      <Select
                        value={workArrangement}
                        onValueChange={setWorkArrangement}
                      >
                        <SelectTrigger
                          id="workType"
                          className="bg-muted border-border text-foreground"
                        >
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent className="bg-popover border-border">
                          {WORK_ARRANGEMENTS.map((item) => (
                            <SelectItem key={item.value} value={item.value}>
                              {item.label}
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label
                      htmlFor="locations"
                      className="text-muted-foreground"
                    >
                      Preferred Locations
                    </Label>
                    <Input
                      id="locations"
                      placeholder="San Francisco, New York, Remote"
                      value={locations}
                      onChange={(event) => setLocations(event.target.value)}
                      disabled={isLoadingUser}
                      className="bg-muted border-border text-foreground placeholder:text-muted-foreground"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="skills" className="text-muted-foreground">
                      Key Skills
                    </Label>
                    <Textarea
                      id="skills"
                      rows={3}
                      placeholder="React, TypeScript, Next.js, Node.js"
                      value={skills}
                      onChange={(event) => setSkills(event.target.value)}
                      disabled={isLoadingUser}
                      className="bg-muted border-border text-foreground placeholder:text-muted-foreground"
                    />
                  </div>

                  <Button
                    type="submit"
                    disabled={isSavingPrefs || isLoadingUser}
                    className="bg-cyan-500 hover:bg-cyan-600 text-white border-0"
                  >
                    {isSavingPrefs ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4 mr-2" />
                    )}
                    Save Preferences
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="notifications" className="space-y-6">
                <form
                  onSubmit={handleSaveNotifications}
                  className="space-y-6"
                >
                  <div>
                    <h3 className="text-lg font-semibold mb-4 text-foreground">
                      Notification Preferences
                    </h3>
                    <div className="space-y-4">
                      {NOTIFICATION_ITEMS.map((item) => (
                        <div
                          key={item.id}
                          className="flex items-center justify-between p-4 border border-border rounded-lg bg-muted/50"
                        >
                          <div>
                            <p className="font-medium text-foreground">
                              {item.label}
                            </p>
                            <p className="text-sm text-muted-foreground">
                              {item.description}
                            </p>
                          </div>
                          <Switch
                            checked={notifications[item.id] ?? true}
                            onCheckedChange={(checked) =>
                              setNotifications((current) => ({
                                ...current,
                                [item.id]: checked,
                              }))
                            }
                          />
                        </div>
                      ))}
                    </div>
                  </div>

                  <Button
                    type="submit"
                    disabled={isSavingNotifications}
                    className="bg-cyan-500 hover:bg-cyan-600 text-white border-0"
                  >
                    {isSavingNotifications ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Save className="w-4 h-4 mr-2" />
                    )}
                    Save Preferences
                  </Button>
                </form>
              </TabsContent>

              <TabsContent value="security" className="space-y-6">
                <form onSubmit={handleChangePassword} className="space-y-4">
                  <div className="space-y-2">
                    <Label
                      htmlFor="currentPassword"
                      className="text-muted-foreground"
                    >
                      Current Password
                    </Label>
                    <Input
                      id="currentPassword"
                      type="password"
                      value={currentPassword}
                      onChange={(event) =>
                        setCurrentPassword(event.target.value)
                      }
                      className="bg-muted border-border text-foreground"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label
                      htmlFor="newPassword"
                      className="text-muted-foreground"
                    >
                      New Password
                    </Label>
                    <Input
                      id="newPassword"
                      type="password"
                      value={newPassword}
                      onChange={(event) => setNewPassword(event.target.value)}
                      className="bg-muted border-border text-foreground"
                    />
                  </div>

                  <div className="space-y-2">
                    <Label
                      htmlFor="confirmPassword"
                      className="text-muted-foreground"
                    >
                      Confirm New Password
                    </Label>
                    <Input
                      id="confirmPassword"
                      type="password"
                      value={confirmPassword}
                      onChange={(event) =>
                        setConfirmPassword(event.target.value)
                      }
                      className="bg-muted border-border text-foreground"
                    />
                  </div>

                  <Button
                    type="submit"
                    disabled={isChangingPassword}
                    className="bg-cyan-500 hover:bg-cyan-600 text-white border-0"
                  >
                    {isChangingPassword ? (
                      <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    ) : (
                      <Lock className="w-4 h-4 mr-2" />
                    )}
                    Update Password
                  </Button>
                </form>
              </TabsContent>
            </Tabs>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
